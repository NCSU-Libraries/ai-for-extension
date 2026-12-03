// Records a "watch it" video for one part of the guide: a prompt from the guide, run in a real AI chat tool, signed out,
// in a separate Chrome (fresh profile, no extensions), then the guide's checks over the real answer.
//
//   node tools/record-ai.mjs tools/videos/<name>.json
//
// The config names the tool (chatgpt or gemini), the prompts (read word for word from site/index.qmd by their
// anchors), the caption for each step, and the checks: a pattern to find in the answer and the question to ask of it.
// It records the browser itself, never the desktop. The wait while the tool writes is cut out of the video. Writes
// site/video/<name>.mp4, <name>-poster.jpg, site/_vid-<name>.md (the video and its transcript) and, for the record,
// build/videos/<name>/answer-<n>.txt with each answer's full text. Needs Google Chrome and ffmpeg.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const CFG = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const NAME = CFG.name;
const BUILD = join(ROOT, 'build', 'videos', NAME);
const FRAMES = join(BUILD, 'frames');
const OUT = join(ROOT, 'site', 'video');
rmSync(BUILD, { recursive: true, force: true });
mkdirSync(FRAMES, { recursive: true });
mkdirSync(OUT, { recursive: true });

// The guide's prompts, word for word: the n-th ```default block after an anchor line in site/index.qmd.
const QMD = readFileSync(join(ROOT, 'site', 'index.qmd'), 'utf8');
function promptFrom(anchor, nth = 0) {
  const at = QMD.indexOf(anchor);
  if (at < 0) throw new Error('anchor not found: ' + anchor);
  const blocks = [...QMD.slice(at).matchAll(/```default\n([\s\S]*?)\n```/g)].map((m) => m[1]);
  return blocks[nth];
}

const SITES = {
  chatgpt: { url: 'https://chatgpt.com/', box: '#prompt-textarea, textarea#mobile-composer-prompt, div.ProseMirror[contenteditable="true"]' },
  gemini: { url: 'https://gemini.google.com/app', box: 'div.ql-editor[contenteditable="true"], rich-textarea [contenteditable="true"]' },
};
const SITE = SITES[CFG.site];
const W = 1280, H = 720, SCALE = 1.5;
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const port = 9900 + Math.floor(Math.random() * 90);
const proc = spawn(process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new',
  '--no-first-run', '--no-default-browser-check', '--disable-extensions', `--user-agent=${UA}`, '--lang=en-US', '--hide-scrollbars',
  `--user-data-dir=${mkdtempSync(join(tmpdir(), 'recai-'))}`, `--remote-debugging-port=${port}`, 'about:blank'], { stdio: 'ignore' });
let target;
for (let i = 0; i < 50 && !target; i++) {
  await sleep(200);
  try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch {}
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pending = new Map();
const frames = [];
let recording = false;
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Page.screencastFrame') {
    if (recording) {
      const file = join(FRAMES, String(frames.length).padStart(6, '0') + '.jpg');
      writeFileSync(file, Buffer.from(m.params.data, 'base64'));
      frames.push({ file, t: m.params.metadata.timestamp });
    }
    send('Page.screencastFrameAck', { sessionId: m.params.sessionId });
  }
});
const send = (method, params = {}) => new Promise((res) => { const n = ++id; pending.set(n, res); ws.send(JSON.stringify({ id: n, method, params })); });
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'evaluate failed');
  return r.result?.result?.value;
};
const js = (v) => JSON.stringify(v);
const now = () => Date.now() / 1000;

// Recording can pause (while the tool writes); each pause becomes a cut, so the video skips the wait.
const cuts = [];
let pausedAt = null;
async function pause() { if (!recording) return; await sleep(200); recording = false; pausedAt = now(); }
async function resume() { if (recording) return; cuts.push([pausedAt, now()]); recording = true; await sleep(300); }

// Overlay on the chat page: caption bar, highlight box, and a full-screen card for the title and the end.
const OVERLAY = `(() => {
  if (document.getElementById('vid-cap')) return;
  const st = document.createElement('style');
  st.textContent = '#vid-cap{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:2147483646;max-width:86%;background:rgba(17,17,17,.92);color:#FFF;'
    + 'font:600 23px/1.4 Inter,system-ui,sans-serif;padding:12px 22px;border-radius:12px;text-align:center;opacity:0;transition:opacity .25s;pointer-events:none}'
    + '#vid-cap.on{opacity:1}#vid-hl{position:fixed;z-index:2147483645;pointer-events:none;border:4px solid #CC0000;border-radius:10px;'
    + 'box-shadow:0 0 0 4000px rgba(0,0,0,.16);opacity:0;transition:opacity .3s}#vid-hl.on{opacity:1}'
    + '#vid-card{position:fixed;inset:0;z-index:2147483647;background:#FFF;display:none;flex-direction:column;justify-content:center;padding:0 9%;'
    + 'box-sizing:border-box;border-top:14px solid #CC0000;font-family:Inter,system-ui,sans-serif;color:#1A1A1A}#vid-card.on{display:flex}'
    + '#vid-card .k{font-size:22px;font-weight:700;color:#CC0000;margin:0 0 14px}#vid-card h1{font-size:52px;line-height:1.12;margin:0 0 20px;font-weight:800}'
    + '#vid-card p{font-size:26px;line-height:1.45;margin:0 0 12px;max-width:1000px}';
  document.head.append(st);
  for (const id of ['vid-cap', 'vid-hl', 'vid-card']) { const d = document.createElement('div'); d.id = id; document.body.append(d); }
})()`;
const transcript = [];
async function caption(text, ms) {
  transcript.push(text);
  await evaluate(`(() => { const c = document.getElementById('vid-cap'); c.textContent = ${js(text)}; c.classList.add('on'); })()`);
  if (ms) await sleep(ms);
}
const uncaption = () => evaluate(`document.getElementById('vid-cap').classList.remove('on')`);
// Cards are built element by element with plain text: some chat pages (Gemini) refuse innerHTML (Trusted Types).
async function card(html, ms) {
  transcript.push(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
  const parts = [...html.matchAll(/<(p|h1)(?: class="([^"]*)")?>([\s\S]*?)<\/\1>/g)].map((m) => ({ tag: m[1], cls: m[2] || '', text: m[3] }));
  await evaluate(`(() => { const c = document.getElementById('vid-card'); c.replaceChildren(...${js(parts)}.map((p) => {
    const e = document.createElement(p.tag); if (p.cls) e.className = p.cls; e.textContent = p.text; return e; })); c.classList.add('on'); })()`);
  await sleep(ms);
  await evaluate(`document.getElementById('vid-card').classList.remove('on')`);
}
const pageText = () => evaluate(`(document.querySelector('main') || document.body).innerText`);

// Find, in the answer after the last prompt bubble, the smallest block whose text matches a pattern; scroll it to the
// middle of the view and draw the highlight around it. Returns false when the answer has no such block.
// A check's pattern can be a list, tried in order. Only whole blocks count (a paragraph, a list item, a heading, a
// table row), never a word: chat pages wrap streamed words in inline spans.
async function highlight(pattern, promptTail) {
  for (const p of [].concat(pattern)) if (await highlightOne(p, promptTail)) return p;
  return false;
}
async function highlightOne(pattern, promptTail) {
  return evaluate(`(async () => {
    const re = new RegExp(${js(pattern)}, 'i');
    const blocks = new Set(['block', 'list-item', 'table-row', 'table', 'flex', 'grid']);   // a table row, not a cell
    const tail = ${js(promptTail)};
    const all = [...document.querySelectorAll('main *, body *')];
    const bubble = all.filter((e) => (e.innerText || '').includes(tail)).sort((a, b) => a.innerText.length - b.innerText.length)[0];
    let best = null;
    for (const el of all) {
      if (el.id && el.id.startsWith('vid-')) continue;
      if (bubble && (bubble.contains(el) || el.contains(bubble) || !(bubble.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING))) continue;
      const t = (el.innerText || '').trim();
      if (!t || t.length > 900 || !re.test(t) || el.offsetParent === null || !blocks.has(getComputedStyle(el).display)) continue;
      if (!best || t.length < best.t.length) best = { el, t };
    }
    const h = document.getElementById('vid-hl');
    if (!best) { h.classList.remove('on'); return false; }
    // Bring the block into the top third of the view: the caption covers the bottom.
    best.el.scrollIntoView({ block: 'start', behavior: 'instant' });
    let sc = best.el.parentElement;
    while (sc && !(sc.scrollHeight > sc.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement;
    const target = best.el.getBoundingClientRect().top - ${H} * 0.24;
    if (sc) sc.scrollBy({ top: target, behavior: 'smooth' }); else window.scrollBy({ top: target, behavior: 'smooth' });
    // Wait until the block stops moving (a long smooth scroll outlasts any fixed wait), then draw the box.
    let lastTop = null;
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 120));
      const top = Math.round(best.el.getBoundingClientRect().top);
      if (top === lastTop && i > 3) break;
      lastTop = top;
    }
    const r = best.el.getBoundingClientRect();
    const x0 = Math.max(4, r.left - 8), x1 = Math.min(${W} - 4, r.right + 8);   // keep the box inside the window
    Object.assign(h.style, { left: x0 + 'px', top: (r.top - 8) + 'px', width: (x1 - x0) + 'px', height: (Math.min(r.height, ${H} - 150) + 16) + 'px' });
    h.classList.add('on');
    return true;
  })()`);
}
const unhighlight = () => evaluate(`document.getElementById('vid-hl').classList.remove('on')`);

// ---------------------------------------------------------------- the run
await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: SCALE, mobile: false });
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
await send('Page.navigate', { url: SITE.url });
await sleep(8000);
await evaluate(OVERLAY);
await send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: W * SCALE, maxHeight: H * SCALE, everyNthFrame: 1 });
recording = true;
const log = [];
let failed = null;
try {
  await card(CFG.title, 5000);
  for (const [n, step] of CFG.steps.entries()) {
    const prompt = promptFrom(step.anchor, step.nth || 0);
    const tail = prompt.trim().split('\n').filter(Boolean).pop().slice(0, 60);
    const box = await evaluate(`(() => { const all = [...document.querySelectorAll(${js(SITE.box)}), ...document.querySelectorAll('textarea, [contenteditable="true"]')];
      const b = all.find((e) => e.offsetParent !== null); if (!b) return null; b.focus(); return b.tagName; })()`);
    if (!box) throw new Error('no prompt box');
    await caption(step.paste, 900);
    await send('Input.insertText', { text: prompt });
    await sleep(step.holdPaste || 2600);
    const before = (await pageText()).length;
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 });
    await caption(step.writing || 'It writes its answer. We cut the wait.', 5500);
    await pause();
    // Done when the page's text has stopped growing for 7 seconds (at most 5 minutes).
    let last = -1, still = 0, len = 0;
    for (let i = 0; i < 300; i++) {
      await sleep(1000);
      len = (await pageText()).length;
      if (len > before + 60 && len === last) { if (++still >= 7) break; } else still = 0;
      last = len;
    }
    const text = await pageText();
    writeFileSync(join(BUILD, `answer-${n + 1}.txt`), text);
    log.push({ step: n + 1, chars: text.length - before });
    await uncaption();
    await resume();
    for (const check of step.checks) {
      const found = await highlight(check.find, tail);
      log.push({ step: n + 1, find: check.find, found });
      await caption(check.caption, check.ms || 5200);
      await unhighlight();
    }
    await uncaption();
  }
  await card(CFG.end, 5500);
} catch (error) { failed = error.message; }
await sleep(300);
const endT = now();
recording = false;
await send('Page.stopScreencast');
await sleep(400);
ws.close();
proc.kill();
console.log(JSON.stringify(log));
if (failed) { console.log('FAILED:', failed); process.exit(1); }

// A frame lasts until the next one, less any cut between them; the last lasts until the end.
const lines = ['ffconcat version 1.0'];
frames.forEach((f, i) => {
  const next = frames[i + 1];
  let d = (next ? next.t : endT) - f.t;
  for (const [a, b] of cuts) if (next && a >= f.t && b <= next.t) d -= (b - a);
  lines.push(`file '${f.file}'`, `duration ${Math.max(0.034, d).toFixed(4)}`);
});
lines.push(`file '${frames[frames.length - 1].file}'`);
writeFileSync(join(BUILD, 'frames.ffconcat'), lines.join('\n') + '\n');
const ffmpeg = process.env.FFMPEG || '/opt/homebrew/bin/ffmpeg';
const video = join(OUT, `${NAME}.mp4`);
const enc = spawnSync(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(BUILD, 'frames.ffconcat'),
  '-vf', 'fps=30,scale=1920:1080:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '26',
  '-movflags', '+faststart', video], { stdio: 'inherit' });
if (enc.status !== 0) { console.log('ffmpeg failed'); process.exit(1); }
spawnSync(ffmpeg, ['-y', '-loglevel', 'error', '-ss', '1.5', '-i', video, '-frames:v', '1', '-q:v', '3', join(OUT, `${NAME}-poster.jpg`)]);
const probe = spawnSync(process.env.FFPROBE || '/opt/homebrew/bin/ffprobe', ['-v', 'error', '-show_entries', 'format=duration',
  '-of', 'default=nw=1:nk=1', video], { encoding: 'utf8' });
const seconds = Math.round(parseFloat(probe.stdout));
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
writeFileSync(join(ROOT, 'site', `_vid-${NAME}.md`), '```{=html}\n<figure class="fig vid">\n'
  + `<video controls preload="none" playsinline poster="video/${NAME}-poster.jpg" width="1920" height="1080" aria-describedby="vid-${NAME}-cap">\n`
  + `<source src="video/${NAME}.mp4" type="video/mp4"></video>\n`
  + `<figcaption id="vid-${NAME}-cap">${esc(CFG.figcaption)} ${Math.floor(seconds / 60)} min ${seconds % 60} s, no sound; the words are in the video and in the transcript below.</figcaption>\n</figure>\n`
  + '<details class="vid-transcript"><summary>Transcript</summary>\n<ol>\n' + transcript.map((t) => `<li>${esc(t)}</li>`).join('\n') + '\n</ol>\n</details>\n```\n');
console.log(`video ${video} (${seconds} s), wrote site/_vid-${NAME}.md`);

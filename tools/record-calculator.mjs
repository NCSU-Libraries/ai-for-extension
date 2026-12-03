// Records "Ask an AI tool to build this calculator" (part 4.3 of the guide) as a captioned 1080p MP4.
//
//   node tools/record-calculator.mjs
//
// Render the site first: it records the real pages in site/_site, the guide and the calculator Claude built in the
// rehearsal (site/examples/calculator-claude.html, unchanged). Claude's reply on the card is quoted from
// instructor/rehearsals/calculator-2026-12-02.md. Writes site/video/calculator.mp4 and calculator-poster.jpg, and
// prints the captions (the page's transcript). Needs Google Chrome and ffmpeg (CHROME, FFMPEG override the paths).
// Same approach as ../agentic-coding-with-claude/tools/record-tour.mjs: screencast frames, then ffmpeg.
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const SITE = join(ROOT, 'site', '_site');
const BUILD = join(ROOT, 'build', 'calc-video');
const FRAMES = join(BUILD, 'frames');
const OUT = join(ROOT, 'site', 'video');
const FACTS = JSON.parse(readFileSync(join(ROOT, 'tools', 'calculator-video.json'), 'utf8'));
const W = 1280, H = 720, SCALE = 1.5;
if (!existsSync(join(SITE, 'examples', 'calculator-claude.html'))) { console.error('Render the site first.'); process.exit(1); }
rmSync(BUILD, { recursive: true, force: true });
mkdirSync(FRAMES, { recursive: true });
mkdirSync(OUT, { recursive: true });

// The site as built, plus /card.html: a plain title or quote card for the scenes between pages.
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.xlsx': 'application/octet-stream' };
const CARD = `<!doctype html><meta charset="utf-8"><title>card</title>
<style>html,body{margin:0;height:100%;background:#FFF;font-family:Inter,system-ui,sans-serif;color:#1A1A1A}
main{height:100%;display:flex;flex-direction:column;justify-content:center;padding:0 9%;box-sizing:border-box;border-top:14px solid #CC0000}
.kicker{font-size:22px;font-weight:700;color:#CC0000;letter-spacing:.02em;margin:0 0 14px}
h1{font-size:54px;line-height:1.12;margin:0 0 22px;font-weight:800}
p{font-size:27px;line-height:1.45;margin:0 0 14px;max-width:1000px}
blockquote{margin:6px 0 0;padding:18px 26px;border-left:8px solid #4156A1;background:#F4F6FB;font-size:25px;line-height:1.5;max-width:1000px}
.who{font-size:20px;color:#5C5D60;margin-top:12px}</style><main id="card"></main>`;
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path === '/card.html') { res.writeHead(200, { 'content-type': types['.html'] }); res.end(CARD); return; }
  const file = join(SITE, path.endsWith('/') ? path + 'index.html' : path);
  if (!file.startsWith(SITE) || !existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const port = 9700 + Math.floor(Math.random() * 200);
const proc = spawn(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
  '--force-color-profile=srgb', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'calcvid-'))}`, `--remote-debugging-port=${port}`, 'about:blank'],
{ stdio: 'ignore' });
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
const errors = [];
let recording = false;
ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  if (msg.method === 'Page.screencastFrame') {
    if (recording) {
      const file = join(FRAMES, String(frames.length).padStart(6, '0') + '.jpg');
      writeFileSync(file, Buffer.from(msg.params.data, 'base64'));
      frames.push({ file, t: msg.params.metadata.timestamp });
    }
    send('Page.screencastFrameAck', { sessionId: msg.params.sessionId });
  }
  if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description);
});
const send = (method, params = {}) => new Promise((res) => { const n = ++id; pending.set(n, res); ws.send(JSON.stringify({ id: n, method, params })); });
async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.result?.exceptionDetails) throw new Error(result.result.exceptionDetails.exception?.description || 'evaluate failed: ' + expression.slice(0, 80));
  return result.result?.result?.value;
}
const js = (v) => JSON.stringify(v);

// Every page gets the same overlay: a drawn cursor that follows real mouse events, a caption bar, and a highlight box.
const OVERLAY = `(() => {
  if (document.getElementById('vid-cursor')) return;
  const style = document.createElement('style');
  style.textContent = '#vid-cursor{position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;transform:translate(-200px,-200px)}'
    + '#vid-cursor svg{display:block;filter:drop-shadow(0 1px 2px rgba(0,0,0,.4))}'
    + '#vid-cap{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:2147483646;max-width:86%;background:rgba(17,17,17,.92);color:#FFF;'
    + 'font:600 24px/1.4 Inter,system-ui,sans-serif;padding:12px 22px;border-radius:12px;text-align:center;opacity:0;transition:opacity .25s}'
    + '#vid-cap.on{opacity:1}'
    + '#vid-hl{position:fixed;z-index:2147483645;pointer-events:none;border:4px solid #CC0000;border-radius:10px;box-shadow:0 0 0 4000px rgba(0,0,0,.18);'
    + 'opacity:0;transition:opacity .3s, all .3s}#vid-hl.on{opacity:1}';
  document.head.append(style);
  const c = document.createElement('div'); c.id = 'vid-cursor';
  c.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M5 2.6 19.2 12.6l-6.4 1.2 3.8 7.2-2.7 1.4-3.8-7.3-4.9 4.3Z" fill="#111" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  const cap = document.createElement('div'); cap.id = 'vid-cap';
  const hl = document.createElement('div'); hl.id = 'vid-hl';
  document.body.append(hl, cap, c);
  document.addEventListener('mousemove', (e) => { c.style.transform = 'translate(' + (e.clientX - 6) + 'px,' + (e.clientY - 3) + 'px)'; }, true);
})()`;

const captions = [];
const transcript = [];   // cards and captions in the order they appear: the page's text version of the video
async function caption(text, ms = 3200) {
  captions.push(text);
  transcript.push(text);
  await evaluate(`(() => { const c = document.getElementById('vid-cap'); c.textContent = ${js(text)}; c.classList.add('on'); })()`);
  await sleep(ms);
}
const uncaption = () => evaluate(`document.getElementById('vid-cap').classList.remove('on')`);
async function highlight(rectExpr) {
  await evaluate(`(() => { const r = ${rectExpr}; const h = document.getElementById('vid-hl'); if (!r) { h.classList.remove('on'); return; }
    Object.assign(h.style, { left: (r.left - 8) + 'px', top: (r.top - 8) + 'px', width: (r.width + 16) + 'px', height: (r.height + 16) + 'px' }); h.classList.add('on'); })()`);
}
const unhighlight = () => evaluate(`document.getElementById('vid-hl').classList.remove('on')`);

let mouse = { x: W * 0.6, y: H * 0.6 };
async function moveTo(x, y, ms = 650) {
  const steps = Math.max(10, Math.round(ms / 16));
  const from = { ...mouse };
  for (let i = 1; i <= steps; i++) {
    const p = i / steps, e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: from.x + (x - from.x) * e, y: from.y + (y - from.y) * e });
    await sleep(ms / steps);
  }
  mouse = { x, y };
}
async function clickAt(x, y) {
  await moveTo(x, y);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}
async function go(url) {
  await send('Page.navigate', { url });
  for (let i = 0; i < 100; i++) { await sleep(100); if ((await evaluate('document.readyState')) === 'complete') break; }
  await sleep(500);
  await evaluate(OVERLAY);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: mouse.x, y: mouse.y });
}
async function scrollToEl(selector, offset = 90, ms = 900) {
  const steps = Math.max(1, Math.round(ms / 16));
  const start = await evaluate('window.scrollY');
  const end = await evaluate(`(() => { const e = document.querySelector(${js(selector)}); return e.getBoundingClientRect().top + window.scrollY - ${offset}; })()`);
  for (let i = 1; i <= steps; i++) {
    const p = i / steps, e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    await evaluate(`window.scrollTo({ top: ${start + (end - start) * e}, behavior: 'instant' })`);
    await sleep(16);
  }
}
const center = (selector) => evaluate(`(() => { const r = document.querySelector(${js(selector)}).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);

// The calculator's sliders, in the prompt's crop order: move each to its acres, visibly, as a person would drag it.
async function setPlan(acres) {
  const n = await evaluate(`document.querySelectorAll('input[type="range"]').length`);
  if (n !== acres.length) throw new Error(`calculator has ${n} sliders, expected ${acres.length}`);
  for (let i = 0; i < acres.length; i++) {
    const info = await evaluate(`(() => { const s = document.querySelectorAll('input[type="range"]')[${i}];
      s.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = s.getBoundingClientRect();
      return { max: parseFloat(s.max || '100'), min: parseFloat(s.min || '0'), value: parseFloat(s.value), left: r.left, width: r.width, y: r.top + r.height / 2 }; })()`);
    const perAcre = info.max <= 1.0001 ? 1 : 1 / 0.05;   // a slider in acres, or in 0.05-acre steps
    const goal = acres[i] * perAcre;
    const xOf = (v) => info.left + 8 + ((v - info.min) / (info.max - info.min)) * (info.width - 16);
    await moveTo(xOf(info.value), info.y, 450);
    const frames_ = 10;
    for (let f = 1; f <= frames_; f++) {
      const v = info.value + (goal - info.value) * (f / frames_);
      const snapped = perAcre === 1 ? Math.round(v / 0.05) * 0.05 : Math.round(v);
      await evaluate(`(() => { const s = document.querySelectorAll('input[type="range"]')[${i}];
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(s, String(${snapped}));
        s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: xOf(snapped), y: info.y });
      mouse = { x: xOf(snapped), y: info.y };
      await sleep(45);
    }
    await sleep(120);
  }
}
// The smallest visible element whose own text matches, as a rectangle (to highlight) and its text.
const findText = (pattern) => `(() => { const re = new RegExp(${js(pattern)});
  let best = null; for (const el of document.querySelectorAll('body *')) {
    if (el.id && el.id.startsWith('vid-')) continue; const t = (el.innerText || '').trim();
    if (!t || !re.test(t) || el.offsetParent === null) continue; if (!best || t.length < best.t.length) best = { el, t }; }
  if (!best) return null; best.el.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = best.el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height, text: best.t }; })()`;

// ---------------------------------------------------------------- scenes
const F = FACTS;
async function card(html, ms) {
  transcript.push(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
  await go(BASE + '/card.html');
  await evaluate(`document.getElementById('card').innerHTML = ${js(html)}; document.getElementById('vid-cursor').style.display = 'none'`);
  await sleep(ms);
}
const scenes = [
  ['title', async () => {
    await card(`<p class="kicker">AI 101 for Extension · Working with Farm Data · part 4.3</p><h1>Ask an AI tool to build this calculator</h1>
      <p>Then check what it built with numbers you already know.</p>`, 4500);
  }],
  ['copy', async () => {
    await go(BASE + '/index.html');
    await scrollToEl('#sec-plan', 70, 1);
    await caption('In the planner, press step 3: her own numbers, and the best plan for season 4.', 600);
    const b = await center('[data-step="3"]');
    await clickAt(b.x, b.y);
    await sleep(2600);
    await scrollToEl('#pl-calc-text', 260, 1100);
    await highlight(`document.getElementById('pl-calc-text').closest('.pl-prompt').getBoundingClientRect()`);
    await caption('Then copy the prompt "Ask it to build this calculator". It carries her numbers and her limits.', 1400);
    const c = await center('[data-copy="pl-calc-text"]');
    await clickAt(c.x, c.y);
    await sleep(3200);
    await unhighlight();
  }],
  ['claude', async () => {
    await card(`<p class="kicker">Rehearsal · ${F.when}</p><h1>We pasted it into ${F.model}.</h1>
      <blockquote>${F.reply}</blockquote><p class="who">${F.replyNote}</p>`, 12500);
  }],
  ['built', async () => {
    await go(BASE + '/examples/calculator-claude.html');
    await caption('This is the calculator Claude built. We haven\'t changed a line of it.', 4200);
    await caption('Check it with a plan you know: the planner\'s best plan for season 4.', 800);
    await setPlan(F.best.acres);
    await sleep(500);
    const r = await evaluate(findText(F.best.find));
    if (r) await highlight(js(r));
    await caption(F.best.caption, 5200);
    await unhighlight();
  }],
  ['over', async () => {
    await caption('Now a plan that runs over in August: her first season\'s plan, with her own numbers.', 800);
    await setPlan(F.season1.acres);
    await sleep(500);
    let r = await evaluate(findText(F.season1.findTotal));
    if (r) await highlight(js(r));
    await caption(F.season1.captionTotal, 4000);
    r = await evaluate(findText(F.season1.find));
    if (r) await highlight(js(r));
    await caption(F.season1.caption, 5000);
    await unhighlight();
  }],
  ['end', async () => {
    await card(`<p class="kicker">The check</p><h1>Test what an AI tool builds the way you test what it says.</h1>
      <p>Use numbers you already know the answer to. If they don't match, find out why before you hand it to a farmer.</p>`, 5500);
  }],
];

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: SCALE, mobile: false });
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
await send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: W * SCALE, maxHeight: H * SCALE, everyNthFrame: 1 });
recording = true;
let failed = null;
for (const [name, run] of scenes) {
  const started = Date.now();
  try { await run(); } catch (error) { failed = name + ': ' + error.message; break; }
  console.log('scene', name.padEnd(8), ((Date.now() - started) / 1000).toFixed(1) + 's');
}
await sleep(300);
const endT = Date.now() / 1000;
recording = false;
await send('Page.stopScreencast');
await sleep(400);
ws.close();
proc.kill();
server.close();
if (failed) { console.log('FAILED in scene', failed); process.exit(1); }
if (errors.length) console.log('page errors:', errors.join(' | '));
console.log('frames', frames.length);

const lines = ['ffconcat version 1.0'];
frames.forEach((frame, i) => {
  const next = frames[i + 1];
  lines.push(`file '${frame.file}'`, `duration ${(next ? next.t - frame.t : Math.max(0.5, endT - frame.t)).toFixed(4)}`);
});
lines.push(`file '${frames[frames.length - 1].file}'`);
writeFileSync(join(BUILD, 'frames.ffconcat'), lines.join('\n') + '\n');
const ffmpeg = process.env.FFMPEG || '/opt/homebrew/bin/ffmpeg';
const video = join(OUT, 'calculator.mp4');
const enc = spawnSync(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(BUILD, 'frames.ffconcat'),
  '-vf', 'fps=30,scale=1920:1080:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '26',
  '-movflags', '+faststart', video], { stdio: 'inherit' });
console.log(enc.status === 0 ? 'video ' + video : 'ffmpeg failed');
spawnSync(ffmpeg, ['-y', '-loglevel', 'error', '-ss', '1.5', '-i', video, '-frames:v', '1', '-q:v', '3', join(OUT, 'calculator-poster.jpg')], { stdio: 'inherit' });
writeFileSync(join(BUILD, 'captions.json'), JSON.stringify(captions, null, 1));
// The page's include: the video, then the same words as a transcript, for anyone who can't watch it.
const probe = spawnSync(process.env.FFPROBE || '/opt/homebrew/bin/ffprobe', ['-v', 'error', '-show_entries', 'format=duration',
  '-of', 'default=nw=1:nk=1', video], { encoding: 'utf8' });
const seconds = Math.round(parseFloat(probe.stdout));   // the encoded file's own length, end card included
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
writeFileSync(join(ROOT, 'site', '_vid-calculator.md'), '```{=html}\n<figure class="fig vid">\n'
  + '<video controls preload="none" playsinline poster="video/calculator-poster.jpg" width="1920" height="1080" aria-describedby="vid-calc-cap">\n'
  + '<source src="video/calculator.mp4" type="video/mp4"></video>\n'
  + `<figcaption id="vid-calc-cap">The calculator Claude built from this prompt, checked against the planner. ${Math.floor(seconds / 60)} min ${seconds % 60} s, no sound; the words are in the video and in the transcript below.</figcaption>\n</figure>\n`
  + '<details class="vid-transcript"><summary>Transcript</summary>\n<ol>\n' + transcript.map((t) => `<li>${esc(t)}</li>`).join('\n') + '\n</ol>\n</details>\n```\n');
console.log('wrote site/_vid-calculator.md (' + seconds + ' s)');
console.log('captions:\n- ' + captions.join('\n- '));

// Dev only: open chapter 3 for real, tap through captions and drag every trap onto the map.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const [url, out] = process.argv.slice(2);
const port = 9335;
const chrome = spawn('/mnt/c/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', `--remote-debugging-port=${port}`, '--user-data-dir=C:\\Temp\\chrome-xmas17-drag',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--window-size=390,780', 'about:blank'
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 40 && !target; i++) { await sleep(500); try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch {} }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pending = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true })).result?.result?.value;
const mouse = (type, x, y, buttons = 1) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
const tap = async (x, y) => { await mouse('mousePressed', x, y); await mouse('mouseReleased', x, y, 0); };
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 1, mobile: true });
await send('Page.enable');
await send('Page.navigate', { url });
await sleep(2500);
const b = JSON.parse(await ev(`JSON.stringify(document.querySelector('#card button.big').getBoundingClientRect())`));
await tap(b.x + 20, b.y + 10);
for (let i = 0; i < 40; i++) {
  await sleep(700);
  if ((await ev('__story.hint()')).includes('Drag')) break;
  await tap(195, 740);
}
console.log('hint:', await ev('__story.hint()'));
for (let k = 0; k < 4; k++) {
  const [a, z] = JSON.parse(await ev(`(() => { const t = __story.traps[${k}]; const a = __story.toScreen(t.obj.position.clone().setY(0.08)); const z = __story.toScreen(t.spot.clone().setY(0.12)); return JSON.stringify([a, z]); })()`));
  await mouse('mousePressed', a.x, a.y);
  for (let s = 1; s <= 10; s++) { await mouse('mouseMoved', a.x + (z.x - a.x) * s / 10, a.y + (z.y - a.y) * s / 10); await sleep(30); }
  await mouse('mouseReleased', z.x, z.y, 0);
  await sleep(1500);
  console.log('trap', k, 'done:', await ev(`__story.traps[${k}].done`));
  await tap(195, 740); await sleep(500); await tap(195, 740); await sleep(600);
}
const shot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
console.log('errors:', await ev('JSON.stringify(window.__errors)'), 'caption:', await ev(`document.querySelector('#caption .text').textContent`));
await send('Browser.close').catch(() => {});
chrome.kill(); process.exit(0);

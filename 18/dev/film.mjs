// Dev only: play a page in headless Chrome and save a screenshot every few seconds.
// node dev/film.mjs <url> <outPrefix> <count> <everyMs> [w] [h]
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const [url, out, count = 10, every = 2000, w = 390, h = 780] = process.argv.slice(2);
const port = 9334;
const chrome = spawn('/mnt/c/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', `--remote-debugging-port=${port}`, '--user-data-dir=C:\\Temp\\chrome-xmas17-film',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars', `--window-size=${w},${h}`, 'about:blank'
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 40 && !target; i++) {
  await sleep(500);
  try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch {}
}
if (!target) { console.error('no chrome'); chrome.kill(); process.exit(1); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pending = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Emulation.setDeviceMetricsOverride', { width: +w, height: +h, deviceScaleFactor: 1, mobile: +w < 600 });
await send('Page.enable');
await send('Page.navigate', { url });
await sleep(1500);
for (let i = 0; i < +count; i++) {
  await sleep(+every);
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 70 });
  writeFileSync(`${out}${String(i).padStart(2, '0')}.jpg`, Buffer.from(shot.result.data, 'base64'));
}
const info = await send('Runtime.evaluate', { expression: 'JSON.stringify({e: window.__errors, calls: window.__story && __story.calls(), cap: document.querySelector("#caption .text").textContent})', returnByValue: true });
console.log(info.result?.result?.value);
await send('Browser.close').catch(() => {});
chrome.kill();
process.exit(0);

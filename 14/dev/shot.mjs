// Dev only: screenshot a page with headless Chrome on Windows via CDP.
// node dev/shot.mjs <url> <out.png> <width> <height> <waitMs> [js to run after load]
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const [url, out, w = 390, h = 780, wait = 4000, js = ''] = process.argv.slice(2);
const port = 9333;
const chrome = spawn('/mnt/c/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', `--remote-debugging-port=${port}`, '--user-data-dir=C:\\Temp\\chrome-xmas13-cdp',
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
await sleep(2500);
if (js) { const r = await send('Runtime.evaluate', { expression: js }); if (r.result?.exceptionDetails) console.error(JSON.stringify(r.result.exceptionDetails)); }
await sleep(+wait);
const errs = await send('Runtime.evaluate', { expression: 'JSON.stringify(window.__errors||[])', returnByValue: true });
if (process.env.OUT) { const o = await send('Runtime.evaluate', { expression: process.env.OUT, returnByValue: true }); console.log('OUT', o.result?.result?.value); }
const shot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
console.log('saved', out, errs.result?.result?.value);
send('Browser.close').catch(() => {}); await sleep(300);
chrome.kill();
process.exit(0);

// Screenshot driver for Starfall Survey. Serves game/ on --port already, then
// opens each ?shot= URL in headless Chrome over CDP, waits for
// window.__shotReady, and saves a JPEG. Node standard library only
// (global WebSocket and fetch). Usage:
//   node shot.mjs <port> <outdir> <shot> [...]
// Example: node shot.mjs 8123 screenshots start play scan complete
import { writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';

const [port, outdir, ...shots] = process.argv.slice(2);
const CHROME = process.env.CHROME_BIN || '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const NAMES = { start: '1-title', play: '2-flight', scan: '3-scan', complete: '4-complete' };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function findPage() {
  for (let i = 0; i < 30; i += 1) {
    try {
      const res = await fetch('http://127.0.0.1:9223/json/list');
      const targets = await res.json();
      const page = targets.find((t) => t.type === 'page');
      if (page) return page;
    } catch {
      // Chrome is still starting; retry.
    }
    await sleep(500);
  }
  throw new Error('no CDP page target');
}

const chrome = spawn(CHROME, [
  '--headless=new',
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--remote-debugging-port=9223',
  '--window-size=1280,720',
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--hide-scrollbars',
  'about:blank',
], { stdio: 'ignore' });

const errors = [];
try {
  const target = await findPage();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      errors.push(`EXCEPTION: ${d.text} ${d.exception?.description || ''}`);
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push(`console error: ${msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`);
    }
  };
  const send = (method, params = {}) => {
    const mid = ++id;
    return new Promise((resolve) => {
      pending.set(mid, resolve);
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
  };
  const evaluate = async (expression) => {
    const res = await send('Runtime.evaluate', { expression, returnByValue: true });
    return res.result?.result?.value;
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

  for (const name of shots) {
    const url = `http://127.0.0.1:${port}/index.html?shot=${name}&seed=1`;
    await send('Page.navigate', { url });
    await sleep(1200);
    let ready = false;
    for (let i = 0; i < 40; i += 1) {
      if (await evaluate('window.__shotReady === true')) { ready = true; break; }
      const err = await evaluate('window.__shotError || null');
      if (err) { errors.push(`SHOT ${name} ERROR: ${err}`); break; }
      await sleep(500);
    }
    if (!ready) {
      errors.push(`SHOT ${name}: __shotReady never became true`);
      continue;
    }
    await sleep(300);
    const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
    const data = Buffer.from(shot.result.data, 'base64');
    const outPath = `${outdir}/${NAMES[name] ?? name}.jpg`;
    writeFileSync(outPath, data);
    console.log(`wrote ${outPath} (${data.length} bytes)`);
  }
  ws.close();
} finally {
  chrome.kill('SIGKILL');
}
if (errors.length) {
  console.log('ERRORS:');
  for (const e of errors) console.log(' ', e);
  process.exit(1);
}
console.log('all shots OK');

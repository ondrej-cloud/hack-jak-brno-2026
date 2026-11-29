// Dosyta · video „průchod aplikací“: malý klient Chrome DevTools Protocol (bez knihoven, Node 22+ má WebSocket a fetch).
// Spustí Chrome bez okna (headless=new), s GPU přes Metal, aby běželo 3D na stanici. Profil je dočasný a po skončení se smaže.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export const cekej = ms => new Promise(r => setTimeout(r, ms));

export async function spustChrome({ sirka = 1920, vyska = 1080, hustota = 1, gpu = true, pruhledne = false } = {}) {
  const port = 9500 + Math.floor(Math.random() * 400);
  const profil = mkdtempSync(join(tmpdir(), 'dosyta-video-'));
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profil}`,
    `--window-size=${sirka},${vyska + 100}`, `--force-device-scale-factor=${hustota}`, '--hide-scrollbars', '--force-color-profile=srgb', '--no-first-run', '--no-default-browser-check',
    '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows', ...(gpu ? ['--use-angle=metal', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'] : ['--disable-gpu']),
    'about:blank'], { stdio: 'ignore' });
  const uklid = () => { try { chrome.kill('SIGKILL'); } catch (e) {} try { rmSync(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 }); } catch (e) {} };
  process.on('exit', uklid);
  process.on('SIGINT', () => process.exit(130));
  process.on('SIGTERM', () => process.exit(143));

  let cil;
  for (let i = 0; i < 80 && !cil; i++) { await cekej(150); try { cil = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch (e) {} }
  if (!cil) throw new Error('Chrome se nespustil');
  const ws = new WebSocket(cil.webSocketDebuggerUrl);
  await new Promise((r, e) => { ws.onopen = r; ws.onerror = e; });
  let id = 0;
  const ceka = new Map(), posluchaci = new Map(), chyby = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && ceka.has(m.id)) { const [r, rej] = ceka.get(m.id); ceka.delete(m.id); m.error ? rej(new Error(m.error.message)) : r(m.result); return; }
    if (m.method === 'Runtime.exceptionThrown') chyby.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') chyby.push(m.params.args.map(a => a.value || a.description).join(' '));
    for (const f of posluchaci.get(m.method) || []) f(m.params);
  };
  const posli = (method, params = {}) => new Promise((r, rej) => { ceka.set(++id, [r, rej]); ws.send(JSON.stringify({ id, method, params })); });
  const na = (method, f) => { if (!posluchaci.has(method)) posluchaci.set(method, []); posluchaci.get(method).push(f); };
  const js = async (expression, awaitPromise = true) => {
    const r = await posli('Runtime.evaluate', { expression, returnByValue: true, awaitPromise });
    if (r.exceptionDetails) throw new Error('js: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    return r.result && r.result.value;
  };
  await posli('Runtime.enable');
  await posli('Page.enable');
  await posli('Emulation.setDeviceMetricsOverride', { width: sirka, height: vyska, deviceScaleFactor: hustota, mobile: false });
  if (pruhledne) await posli('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  const jdi = async (url, ms = 1200) => { await posli('Page.navigate', { url }); await cekej(ms); };
  const foto = async (format = 'png', quality) => Buffer.from((await posli('Page.captureScreenshot', { format, ...(quality ? { quality } : {}), captureBeyondViewport: false })).data, 'base64');
  return { posli, na, js, jdi, foto, chyby, zavri: () => { try { ws.close(); } catch (e) {} uklid(); } };
}

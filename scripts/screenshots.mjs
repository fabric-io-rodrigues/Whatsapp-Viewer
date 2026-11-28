// Gera os prints do README (docs/screenshots) com a conversa de EXEMPLO (inventada).
// Abre o Chrome/Edge em modo headless e controla a página pelo DevTools Protocol.
//
// Uso:  npm run build && npm run preview   (em outro terminal)
//       npm run screenshots
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';

const BASE = process.env.APP_URL ?? 'http://localhost:4173/Whatsapp-Viewer/';
const OUT = 'docs/screenshots';
const PORT = 9333;

const BROWSERS = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);

const browserPath = BROWSERS.find((p) => existsSync(p));
if (!browserPath) throw new Error('Chrome/Edge não encontrado (defina CHROME_PATH).');

const profile = await mkdtemp(join(tmpdir(), 'wv-shots-'));
const browser = spawn(
  browserPath,
  [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--hide-scrollbars',
    '--lang=pt-BR',
    'about:blank',
  ],
  { stdio: 'ignore' },
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function connect() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      // ainda iniciando
    }
    await sleep(200);
  }
  throw new Error('Não foi possível conectar ao navegador.');
}

const ws = new WebSocket(await connect());
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let nextId = 0;
const pending = new Map();
ws.addEventListener('message', (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else resolve(msg.result);
  }
});
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });

/** Executa JS na página (aceita await) e devolve o resultado. */
async function run(js) {
  const res = await send('Runtime.evaluate', {
    expression: `(async () => { ${js} })()`,
    awaitPromise: true,
    returnByValue: true,
  });
  if (res.exceptionDetails)
    throw new Error(res.exceptionDetails.exception?.description ?? 'erro JS');
  return res.result.value;
}

async function viewport(width, height, { mobile = false, dark = false } = {}) {
  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 2,
    mobile,
  });
  await send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }],
  });
}

async function go(hash) {
  await run(`location.hash = ${JSON.stringify(hash)}; await new Promise(r => setTimeout(r, 900));`);
}

async function shot(name) {
  await sleep(700);
  // Fecha avisos temporários (ex.: "Pronto para usar sem internet") antes do print.
  await run(
    `document.querySelector('[aria-label="Fechar aviso"]')?.click(); await new Promise(r => setTimeout(r, 300));`,
  );
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  const png = await sharp(Buffer.from(data, 'base64'))
    .png({ compressionLevel: 9, palette: true, quality: 90 })
    .toBuffer();
  await writeFile(join(OUT, `${name}.png`), png);
  console.log(`${name}.png  ${(png.length / 1024).toFixed(0)} KB`);
}

/** Abre a conversa cujo título contém `title` e espera as mídias carregarem. */
async function openChat(title) {
  await go('#/conversas');
  await run(`
    const a = [...document.querySelectorAll('nav[aria-label="Lista de conversas"] a')]
      .find((el) => el.innerText.includes(${JSON.stringify(title)}));
    a.click();
    await new Promise(r => setTimeout(r, 2500));
  `);
}

/** Rola a conversa até a mensagem que contém `text` (como se fosse o usuário). */
async function scrollToText(text, block = 'center') {
  await run(`
    const log = document.querySelector('[role="log"]');
    log.dispatchEvent(new WheelEvent('wheel', { deltaY: -1, bubbles: true }));
    for (let i = 0; i < 60; i++) {
      const el = [...log.querySelectorAll('[data-index]')].find((d) => d.innerText.includes(${JSON.stringify(text)}));
      if (el) { el.scrollIntoView({ block: ${JSON.stringify(block)} }); break; }
      log.scrollTop -= 300;
      await new Promise(r => setTimeout(r, 80));
    }
    await new Promise(r => setTimeout(r, 1500));
  `);
}

try {
  await mkdir(OUT, { recursive: true });
  await send('Page.enable');
  await send('Runtime.enable');

  // 1) Importação do exemplo (claro, desktop)
  await viewport(1280, 820);
  await send('Page.navigate', { url: `${BASE}#/importar` });
  await sleep(2500);
  await run(`
    [...document.querySelectorAll('button')].find(b => b.textContent.includes('conversa de exemplo')).click();
    for (let i = 0; i < 100; i++) {
      await new Promise(r => setTimeout(r, 200));
      const li = document.querySelector('main li.p-4');
      if (li && /pronto|importado/.test(li.innerText)) break;
    }
    window.scrollTo(0, 0);
  `);
  await shot('importacao');

  // 2) Conversa em grupo — escuro, desktop
  await viewport(1280, 820, { dark: true });
  await openChat('Viagem para a Serra');
  await scrollToText('Que vista');
  await shot('conversa-escuro');

  // 3) Mesma conversa — claro, desktop (contato, localização, áudio, documento)
  await viewport(1280, 820);
  await openChat('Viagem para a Serra');
  await scrollToText('montar o', 'center');
  await shot('conversa-claro');

  // 4) Galeria de mídia — escuro
  await viewport(1280, 820, { dark: true });
  await openChat('Viagem para a Serra');
  await run(
    `document.querySelector('[aria-label="Mídia, documentos e links"]').click(); await new Promise(r => setTimeout(r, 1500));`,
  );
  await shot('galeria');

  // 5) Busca global — claro
  await viewport(1280, 820);
  await go('#/conversas');
  await run(`
    const input = document.querySelector('input[placeholder="Buscar conversas e mensagens"]');
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    set.call(input, 'viagem'); input.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise(r => setTimeout(r, 1500));
  `);
  await shot('busca');

  // 6) Celular — escuro
  await viewport(390, 844, { mobile: true, dark: true });
  await openChat('Viagem para a Serra');
  await scrollToText('Pôr do sol', 'start');
  await shot('celular-escuro');

  // 7) Celular — lista de conversas, claro
  await viewport(390, 844, { mobile: true });
  await go('#/conversas');
  await run(
    `document.querySelector('[aria-label="Limpar busca"]')?.click(); await new Promise(r => setTimeout(r, 500));`,
  );
  await shot('celular-lista');
} finally {
  ws.close();
  browser.kill();
  await sleep(500);
  await rm(profile, { recursive: true, force: true }).catch(() => undefined);
}

/**
 * Takes the website pictures used by README.md and docs/guide, from a local app with a sample day.
 *
 *   node --env-file=.env scripts/dev-local-app.mjs --production --sample
 *   node scripts/capture-readme-pictures.mjs [output folder]
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.resolve(process.argv[2] ?? path.join(root, 'assets/screenshots'));
const { accounts, webPort } = JSON.parse(
  fs.readFileSync(path.join(root, 'artifacts/local/dev-app/accounts.json'), 'utf8')
);
const origin = `http://localhost:${webPort}`;
const browser = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((file) => file && fs.existsSync(file));
if (!browser) throw new Error('Chrome or Edge was not found. Set CHROME_PATH.');

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'daynori-pictures-'));
const chrome = spawn(
  browser,
  [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--hide-scrollbars',
    // Nori stands still, so every run gives the same picture.
    '--force-prefers-reduced-motion',
    'about:blank',
  ],
  { stdio: ['ignore', 'ignore', 'pipe'] }
);
const port = await new Promise((resolve, reject) => {
  chrome.stderr.on('data', (chunk) => {
    const found = /127\.0\.0\.1:(\d+)/.exec(String(chunk));
    if (found) resolve(found[1]);
  });
  chrome.once('exit', () => reject(new Error('The browser closed before it was ready.')));
});
const pages = await fetch(`http://127.0.0.1:${port}/json`).then((response) => response.json());
const socket = new WebSocket(pages.find((page) => page.type === 'page').webSocketDebuggerUrl);
await new Promise((resolve) => (socket.onopen = resolve));

let nextId = 0;
const waiting = new Map();
socket.onmessage = ({ data }) => {
  const message = JSON.parse(data);
  waiting.get(message.id)?.(message);
  waiting.delete(message.id);
};
const send = async (method, params = {}) => {
  const id = ++nextId;
  const answer = new Promise((resolve) => waiting.set(id, resolve));
  socket.send(JSON.stringify({ id, method, params }));
  const { result, error } = await answer;
  if (error) throw new Error(`${method}: ${error.message}`);
  return result;
};
const read = async (expression) => {
  const { result, exceptionDetails } = await send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description);
  return result.value;
};
const until = async (expression, what) => {
  for (let tries = 0; tries < 80; tries += 1) {
    if (await read(expression)) return;
    await wait(250);
  }
  const seen = await read('document.body.innerText.slice(0, 600)');
  throw new Error(`Never appeared: ${what}. The page says:\n${seen}`);
};
const shows = (text) =>
  until(`document.body.innerText.includes(${JSON.stringify(text)})`, `"${text}"`);

async function open(route) {
  await send('Page.navigate', { url: origin + route });
  await until(
    `location.pathname === ${JSON.stringify(route)} && document.readyState === 'complete'`,
    route
  );
}
async function look({ width, height, mobile = false, dark = false }) {
  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: mobile ? 2 : 1.5,
    mobile,
  });
  // The saved choice wins over the system one, so set both.
  await send('Emulation.setEmulatedMedia', {
    features: [
      { name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' },
      { name: 'prefers-reduced-motion', value: 'reduce' },
    ],
  });
}
async function picture(name) {
  await until(`!document.querySelector('.dn-toast')`, 'a page without messages');
  await wait(1500);
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, `${name}.png`), Buffer.from(data, 'base64'));
  console.log(`Saved ${name}.png`);
}
const fill = (selector, value) =>
  read(`(() => {
    const field = document.querySelector(${JSON.stringify(selector)});
    const type = field.tagName === 'TEXTAREA' ? HTMLTextAreaElement : HTMLInputElement;
    Object.getOwnPropertyDescriptor(type.prototype, 'value').set.call(field, ${JSON.stringify(value)});
    field.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
const tap = (name, whole = false) =>
  read(`(() => {
    const name = ${JSON.stringify(name)};
    const target = [...document.querySelectorAll('main button, main a, header button, button')].find(
      (item) => {
        const label = (item.getAttribute('aria-label') || item.innerText).trim();
        return item.getBoundingClientRect().width > 0 &&
          (${whole} ? label === name : label.startsWith(name));
      });
    if (!target) throw new Error('No button named ' + name);
    target.click();
  })()`);

const desktop = { width: 1280, height: 800 };
try {
  await send('Page.enable');
  // Pages greet by the hour, so every picture is taken at half past nine in the morning.
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `{
      const Real = Date;
      const shift = new Real().setHours(9, 30, 0, 0) - Real.now();
      globalThis.Date = class extends Real {
        constructor(...parts) { parts.length ? super(...parts) : super(Real.now() + shift); }
        static now() { return Real.now() + shift; }
      };
    }`,
  });
  await look(desktop);
  await open('/today');
  await shows('Sign in');
  await tap('Sign in');
  await until(`!!document.querySelector('input[type=password]')`, 'the sign-in form');
  await fill('input[type=email]', accounts[0].email);
  await fill('input[type=password]', accounts[0].password);
  await read(`document.querySelector('input[type=password]').form.requestSubmit()`);
  await shows('Pay the electricity bill');
  await picture('web-today-light');

  await open('/plan');
  await shows('Pay the electricity bill');
  await tap('All', true);
  await shows('Renew the passport');
  await picture('web-plan');
  await open('/plan/calendar');
  await shows('Team meeting');
  await picture('web-calendar');
  await open('/files');
  await shows('Government');
  await picture('web-files');
  await open('/expenses');
  await shows('Groceries');
  await picture('web-expenses');

  await look({ ...desktop, dark: true });
  await open('/today');
  await shows('Pay the electricity bill');
  await picture('web-today-dark');
} finally {
  await send('Browser.close').catch(() => undefined);
  chrome.kill();
  await wait(500);
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
process.exit(0);

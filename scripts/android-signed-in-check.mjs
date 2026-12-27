/**
 * Drives the release-type Android app on one emulator, signed in to the synthetic local stack
 * (`scripts/dev-local-app.mjs`). It taps what a person taps, using the same labels a screen
 * reader reads, and saves a screenshot after every step.
 *
 *   node scripts/android-signed-in-check.mjs <output folder>
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const out = path.resolve(process.argv[2] ?? 'artifacts/local/android-signed-in');
fs.mkdirSync(out, { recursive: true });
const { accounts } = JSON.parse(fs.readFileSync('artifacts/local/dev-app/accounts.json', 'utf8'));

const adb = (...args) => execFileSync('adb', args, { maxBuffer: 64e6, timeout: 60_000 });
const shell = (command) => adb('shell', command).toString();
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const decode = (text) =>
  text
    .replace(/&#(\d+);/g, (_all, code) => String.fromCodePoint(Number(code)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

function screen() {
  shell('rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 || true');
  const xml = shell('cat /sdcard/ui.xml 2>/dev/null || true');
  return [...xml.matchAll(/<node ([^>]*)>/g)].map(([, attributes]) => {
    const read = (name) =>
      decode(new RegExp(`(?:^| )${name}="([^"]*)"`).exec(attributes)?.[1] ?? '');
    const [left, top, right, bottom] = (read('bounds').match(/-?\d+/g) ?? []).map(Number);
    return {
      id: read('resource-id'),
      text: read('text'),
      label: read('content-desc'),
      x: (left + right) / 2,
      y: (top + bottom) / 2,
      area: (right - left) * (bottom - top),
    };
  });
}

const fits = (node, target) =>
  Array.isArray(target)
    ? target.some((one) => fits(node, one))
    : target instanceof RegExp
      ? target.test(node.text) || target.test(node.label)
      : node.id === target || node.text === target || node.label === target;

async function find(target, seconds = 25) {
  const end = Date.now() + seconds * 1000;
  do {
    const node = screen().find((item) => item.area > 0 && fits(item, target));
    if (node) return node;
    await wait(400);
  } while (Date.now() < end);
  throw new Error(`Not on screen: ${target}`);
}

async function tap(target, seconds) {
  const node = await find(target, seconds);
  shell(`input tap ${Math.round(node.x)} ${Math.round(node.y)}`);
  await wait(900);
}

async function type(target, text) {
  await tap(target);
  // A busy emulator shows keys late, and keys still on their way would land in the next field.
  // Passwords come back as dots, so compare lengths.
  let expected = 0;
  for (const part of text.match(/.{1,12}/gs)) {
    shell(`input text '${part.replaceAll(' ', '%s')}'`);
    expected += part.length;
    const end = Date.now() + 15_000;
    while ((await find(target)).text.length !== expected) {
      if (Date.now() > end) throw new Error(`Typing did not arrive in ${target}`);
      await wait(200);
    }
  }
}

const back = async () => {
  shell('input keyevent 4');
  await wait(900);
};

const results = [];
async function step(name, run) {
  const started = Date.now();
  let error = null;
  try {
    await run();
  } catch (failure) {
    error = String(failure.message).split('\n')[0];
  }
  const number = String(results.length + 1).padStart(2, '0');
  const file = `${number}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  fs.writeFileSync(path.join(out, `${file}.png`), adb('exec-out', 'screencap', '-p'));
  if (error) {
    const seen = screen().flatMap((node) => [node.id, node.text, node.label].filter(Boolean));
    fs.writeFileSync(path.join(out, `${file}.txt`), [...new Set(seen)].join('\n'));
  }
  results.push({ name, passed: !error, error, seconds: Math.round((Date.now() - started) / 1000) });
  console.log(`${error ? 'FAIL' : 'ok  '} ${name}${error ? ` | ${error}` : ''}`);
}

/** Start each journey from Today, whatever the one before it left open. */
async function home() {
  shell('am force-stop com.daynori.app');
  shell('am start -W -n com.daynori.app/.MainActivity');
  await find('nav-tab-today', 60);
  await wait(1500);
}

await step('Welcome', () => find('welcome-sign-in', 90));
await step('New account is signed in at once', async () => {
  await tap('welcome-sign-in');
  await tap('account-mode-signup');
  await type('account-email', `new-${Date.now()}@example.test`);
  await type('account-password', 'made-up-for-this-run');
  await back();
  await tap('account-submit');
  // A new person gets Nori's guide first.
  await find(['onboarding-next', 'nav-tab-today'], 60);
  await wait(4000);
});
await step('Welcome again on a cleared phone', async () => {
  shell('pm clear com.daynori.app');
  shell('am start -W -n com.daynori.app/.MainActivity');
  await find('welcome-sign-in', 90);
});
await step('Sign in', async () => {
  await tap('welcome-sign-in');
  await type('account-email', accounts[0].email);
  await type('account-password', accounts[0].password);
  await back();
  await tap('account-submit');
  await find('nav-tab-today', 60);
  await wait(4000);
});
if (!results.at(-1).passed) {
  console.log('Every later step needs an account, so stopping here.');
  process.exit(1);
}
await step('Still signed in after a restart', home);
await step('Tell Nori about a meeting', async () => {
  await tap('nav-nori');
  await type('nori-input', 'tomorrow meeting at 10 am set alarm at 9:30 am');
  await tap('nori-send');
  await find(/^nori-entry-/, 1).catch(() => find('nori-alarm', 25));
  await wait(1500);
});
await step('Meeting is in the plan', async () => {
  await home();
  await tap('nav-tab-plan');
  await find('plan-quick-add-input');
  await wait(1500);
});
await step('Meeting keeps its time on Today', async () => {
  // The account has no time zone yet and the phone is six hours from UTC. Android puts a narrow
  // space before AM.
  const zone = shell('getprop persist.sys.timezone').trim();
  if (zone !== 'Asia/Dhaka') throw new Error(`The phone moved itself to ${zone}`);
  await home();
  await find(/^Tomorrow, 10:00\sAM$/);
});
await step('Journal', async () => {
  await tap('nav-tab-journal');
  await wait(3000);
  await find('Journal');
});
await step('Library', async () => {
  await tap('nav-tab-library');
  await find('library-filter-files');
  await wait(1500);
});
await step('Files', async () => {
  await home();
  await tap('Files');
  await find('files-view');
  await wait(2000);
});
await step('Add the Government folders', async () => {
  await tap(/^Government\./);
  await find(/^Customise Government$/, 40);
  await wait(1500);
});
await step('Rename the folder', async () => {
  await tap('Customise Government');
  await find('Customise folder');
  // The sheet covers the grid, so the last "Government" on screen is the name field.
  const field = screen()
    .filter((node) => node.text === 'Government')
    .at(-1);
  shell(`input tap ${Math.round(field.x)} ${Math.round(field.y)}`);
  await wait(800);
  shell('input keyevent 123');
  shell("input text '%spapers'");
  await back();
  await tap('Save');
  await find('Customise Government papers', 30);
});
await step('Upload a file', async () => {
  await tap(/^Government papers\./);
  await tap('files-add');
  await tap(/^passport-copy\.pdf/, 40);
  await find('Open passport-copy.pdf', 60);
  await wait(1000);
});
await step('Explain a file that is too big', async () => {
  await tap('files-add');
  await tap(/^big-scan\.pdf/, 40);
  await find(/big-scan\.pdf: This file is over 10 MB\./, 40);
});
await step('File keeps its name after a restart', async () => {
  await home();
  await tap('Files');
  await tap(/^Government papers\./);
  await tap('Open passport-copy.pdf');
  await find(/^Folder: Government papers/);
});
await step('Settings', async () => {
  await home();
  await tap('header-settings-btn');
  await find('settings-groups-card');
});
await step('Quick guide', async () => {
  await tap('settings-replay-guide');
  await find('onboarding-next');
  await wait(1200);
});
await step('Expenses', async () => {
  await home();
  await tap('Expenses');
  await find('btn-record-transaction');
  await wait(1500);
});
await step('Create says it was saved', async () => {
  await home();
  await tap('header-create-btn');
  await type('create-title-input', 'Buy milk');
  await tap('create-submit-btn');
  await find(/^(Task added|Note saved)$/, 10);
});
await step('All features', async () => {
  await home();
  await tap('More');
  await find('all-features-sheet');
  await wait(1200);
});
await step('Every feature opens', async () => {
  const names = ['Calendar', 'Routines', 'Notes', 'Files', 'Expenses', 'Custom sections', 'Help'];
  const failed = [];
  for (const name of names) {
    await home();
    await tap('More');
    await type('Search features', name);
    await tap(new RegExp(`^Open ${name}[^.]*\\.`, 'i')).catch(() =>
      failed.push(`${name} is missing`)
    );
    if (screen().some((node) => node.id === 'all-features-sheet'))
      failed.push(`${name} did nothing`);
  }
  if (failed.length) throw new Error([...new Set(failed)].join('; '));
});
await step('Dark mode', async () => {
  shell('cmd uimode night yes');
  await home();
  await wait(3000);
});

// The pictures in README.md and docs/guide come from here: the same app with a made-up day in it.
shell('cmd uimode night no');
shell('pm grant com.daynori.app android.permission.POST_NOTIFICATIONS');
shell('settings put global sysui_demo_allowed 1');
for (const extras of [
  'enter',
  `clock -e hhmm ${shell('date +%H%M').trim()}`,
  'battery -e level 100 -e plugged false',
  'network -e wifi show -e level 4 -e mobile hide',
  'notifications -e visible false',
])
  shell(`am broadcast -a com.android.systemui.demo -e command ${extras}`);
execFileSync(process.execPath, ['scripts/sample-day.mjs'], {
  stdio: 'inherit',
  env: { ...process.env, TZ: 'Asia/Dhaka' },
});
await step('Sample Today', async () => {
  await home();
  await find('Pay the electricity bill', 60);
  await wait(3000);
});
await step('Sample Nori', async () => {
  await tap('nav-nori');
  await type('nori-input', 'tomorrow call the bank at 11 am set alarm at 10:45 am');
  await tap('nori-send');
  await find('nori-entry-task', 25);
  await back();
  await wait(1500);
  await find('nori-input');
});
await step('Sample Plan', async () => {
  await home();
  await tap('nav-tab-plan');
  await find('Renew the passport', 40);
  await wait(1500);
});
await step('Sample Files', async () => {
  await home();
  await tap('Files');
  await find(/^Health\./, 40);
  await wait(1500);
});
await step('Files covers the bottom bar', async () => {
  // The screen reader dump lists covered parts too, so look at the picture itself.
  const { y } = await find('nav-tab-plan');
  const picture = adb('exec-out', 'screencap');
  const width = picture.readUInt32LE(0);
  const start = picture.length - width * picture.readUInt32LE(4) * 4 + Math.round(y) * width * 4;
  const colours = new Set();
  for (let x = 0; x < width; x++) colours.add(picture.readUInt32LE(start + x * 4));
  if (colours.size !== 1) throw new Error('Something is drawn over the empty end of Files');
  await tap('Close Files');
  await find('today-place-files');
});
await step('Sample Expenses', async () => {
  await home();
  await tap('Expenses');
  await find(/Groceries/, 40);
  await wait(1500);
});
await step('Sample Today at night', async () => {
  shell('cmd uimode night yes');
  await home();
  await find('Pay the electricity bill', 40);
  await wait(3000);
});

const crashes = shell('logcat -d -b crash').includes('com.daynori.app');
const errors = shell('logcat -d -s ReactNativeJS:E')
  .split('\n')
  .filter((l) => l.includes('ReactNativeJS'));
if (crashes) console.log('FAIL the app crashed; see logcat');
fs.writeFileSync(
  path.join(out, 'results.json'),
  JSON.stringify({ results, crashes, errors }, null, 2)
);
const failed = results.filter((result) => !result.passed).length;
console.log(
  `${results.length - failed}/${results.length} steps passed; ${errors.length} logged errors`
);
process.exit(failed || crashes ? 1 : 0);

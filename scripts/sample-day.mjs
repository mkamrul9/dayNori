/**
 * Fills one local account with a made-up day, so a first look (and the README pictures) is not
 * empty. Everything goes through the real API; nothing here is a real person's data.
 *
 *   node scripts/sample-day.mjs          fills the first account of a running local app
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createApiClient } from '../packages/api-client/dist/index.js';
import {
  FOLDER_TEMPLATES,
  accountTimeZone,
  addCalendarDays,
  getCalendarDateInTimezone,
} from '../packages/domain/dist/index.js';

const SAMPLE_PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n'
);

/** The instant a wall clock in `timeZone` shows `time` on `date`. */
function instant(date, time, timeZone) {
  const guess = new Date(`${date}T${time}:00Z`);
  const shown = new Date(`${guess.toLocaleString('sv-SE', { timeZone }).replace(' ', 'T')}Z`);
  return new Date(guess.getTime() * 2 - shown.getTime()).toISOString();
}

export async function addSampleDay({ client, workspaceId, apiUrl, timeZone, now = new Date() }) {
  const today = getCalendarDateInTimezone(now, timeZone);
  const day = (offset) => addCalendarDays(today, offset);
  const at = (offset, time) => instant(day(offset), time, timeZone);

  const folders = {};
  const { data: existing } = await client.listFolders(workspaceId);
  for (const template of FOLDER_TEMPLATES) {
    const { name, color, icon } = template;
    // The phone walk-through has already made and renamed one of these.
    const mine = existing.find((folder) => !folder.parentId && folder.icon === icon);
    const { data: parent } = mine
      ? await client.updateFolder(workspaceId, mine.id, { name, baseRevision: mine.revision })
      : await client.createFolder(workspaceId, { name, color, icon });
    folders[template.id] = parent.id;
    if (template.id !== 'government' || mine) continue;
    for (const child of template.children)
      await client.createFolder(workspaceId, { name: child, parentId: parent.id, color });
  }

  for (const [title, priority, deadline] of [
    ['Pay the electricity bill', 'high', { type: 'date', date: today }],
    ['Send the project update', 'normal', { type: 'date', date: today }],
    ['Renew the passport', 'high', { type: 'date', date: day(3) }],
    ['Book a dentist visit', 'normal', { type: 'date', date: day(5) }],
    ['Buy a birthday gift for Mina', 'low', { type: 'none' }],
  ])
    await client.createTask(workspaceId, { title, priority, deadline });

  for (const [title, scheduledTime] of [
    ['Morning walk', '07:00'],
    ['Read ten pages', '21:30'],
  ])
    await client.createRoutine(workspaceId, {
      title,
      scheduledTime,
      timezone: timeZone,
      activeFrom: today,
    });

  for (const [title, offset, start, end] of [
    ['Lunch with Rafi', 0, '13:00', '14:00'],
    ['Team meeting', 1, '10:00', '11:00'],
    ['Family dinner', 2, '20:00', '22:00'],
  ])
    await client.createCalendarEvent(workspaceId, {
      title,
      allDay: false,
      startAt: at(offset, start),
      endAt: at(offset, end),
      timezone: timeZone,
    });

  for (const [title, plainText, purpose] of [
    ['Trip packing list', 'Passport, charger, medicine, umbrella.', 'standard'],
    ['How I file my taxes', 'Collect the salary papers first, then the bank statement.', 'guide'],
    ['Book ideas', 'Ask Mina for the name of the one about the sea.', 'standard'],
  ])
    await client.createNote(workspaceId, { title, plainText, purpose });

  await client.createJournalEntry(workspaceId, {
    title: 'A slow, good morning',
    entryDate: today,
    timezone: timeZone,
    plainText: 'Walked by the lake before work. The air was cool and I felt ready for the day.',
    mood: 'calm',
  });

  for (const [kind, amount, note, offset] of [
    ['income', '45000.00', 'Salary', -1],
    ['expense', '1850.00', 'Groceries', 0],
    ['expense', '320.00', 'Bus and rickshaw', 0],
    ['expense', '1200.00', 'Internet bill', -1],
  ])
    await client.createExpense(workspaceId, {
      kind,
      amount,
      currency: 'BDT',
      note,
      transactionDate: day(offset),
      timezone: timeZone,
    });

  for (const [fileName, folder] of [
    ['passport-copy.pdf', 'government'],
    ['tax-return-2025.pdf', 'government'],
    ['house-contract.pdf', 'private'],
  ]) {
    const { data } = await client.reserveFileUpload(workspaceId, {
      fileName,
      declaredMimeType: 'application/pdf',
      declaredBytes: SAMPLE_PDF.length,
      folderId: folders[folder],
    });
    const url = new URL(data.uploadUrl);
    const sent = await fetch(new URL(url.pathname + url.search, apiUrl), {
      method: 'PUT',
      headers: data.headers,
      body: SAMPLE_PDF,
    });
    if (!sent.ok) throw new Error(`Sample file was refused with status ${sent.status}`);
    await client.finalizeFileUpload(workspaceId, data.reservationId, {
      clientChecksum: crypto.createHash('sha256').update(SAMPLE_PDF).digest('hex'),
    });
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const { accounts, apiPort, authPort } = JSON.parse(
    fs.readFileSync(path.join(root, 'artifacts/local/dev-app/accounts.json'), 'utf8')
  );
  const [{ email, password, workspaceId }] = accounts;
  const signIn = await fetch(`http://127.0.0.1:${authPort}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  if (!signIn.ok) throw new Error('The local sign-in server refused the sample account.');
  const apiUrl = `http://127.0.0.1:${apiPort}`;
  const client = createApiClient({ baseUrl: apiUrl, token: (await signIn.json()).access_token });
  const { data } = await client.getUserPreferences();
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const timeZone = accountTimeZone(data.timeZone, here);
  await addSampleDay({ client, workspaceId, apiUrl, timeZone });
  console.log('Added a sample day.');
}

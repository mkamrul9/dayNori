# Putting Daynori on Google Play

Nothing here has been submitted. The steps marked **You** need your identity, money or a legal
answer, so no script or agent can do them for you.

## What is ready

| Item | Where |
|---|---|
| App icon, 512 × 512 | `icon-512.png` |
| Feature graphic, 1024 × 500 | `feature-graphic-1024x500.png` |
| Signed bundle build | GitHub Actions, "Android Play Store bundle" |
| Upload-key script | `scripts/create-upload-key.ps1` |
| Listing text, data-safety answers | below |
| Privacy policy | `/privacy` on the web app |
| Account deletion page | `/account-deletion` on the web app |

## Steps

1. **You:** open a [Play Console](https://play.google.com/console) developer account. There is a
   one-time registration fee and an identity check.
2. **You:** set `DAYNORI_OPERATOR_NAME` and `DAYNORI_CONTACT_EMAIL` on the web service. The privacy
   page shows them, and Google requires a named operator and contact.
3. **You:** connect an email sender (SMTP) in Supabase, under Authentication → Emails. The built-in
   sender is for testing and reaches very few addresses, so strangers cannot confirm sign-up.
4. **You:** run the key script once, then back up the key file and its password.

   ```powershell
   powershell -File scripts/create-upload-key.ps1
   ```

5. Run the "Android Play Store bundle" workflow with version code 3 or higher. Download
   `daynori.aab`.
6. **You:** create the app in Play Console, turn on Play App Signing, fill in the listing and forms
   from this page, and upload the bundle to **Closed testing**.
7. **You:** new personal developer accounts must run a closed test with at least 12 testers for 14
   days in a row before asking for production access. Check the current rule in Play Console.
8. Take phone and tablet screenshots from the exact build you upload.

## Listing

**Name:** Daynori: say it, it's filed

**Short description (80 characters at most):**
Tell Nori your plans. It files tasks, notes, alarms and expenses for you.

**Full description:**

Say or type one message. Nori sorts it into the right place.

"Meeting tomorrow at 10, alarm 9:30. Buy milk. Spent 250 on lunch."

That is one event, one alarm, one task and one expense, each with an Undo.

- Today shows what matters now
- Tasks, routines and a calendar in one plan
- Notes, lists and a private journal
- Folders for your papers, with your own names, colours and icons
- Expenses
- A home-screen widget to talk to Nori
- Works offline, then syncs to your other devices
- Light and dark themes, larger text, screen-reader support

No ads.

**Do not claim:** end-to-end encryption, guaranteed alarms, an AI chatbot, or shared rooms.

## Data safety answers

| Data | Collected | Shared | Purpose | Optional |
|---|---|---|---|---|
| Email address, name | Yes | No | Account | No |
| Notes, journal, tasks, events | Yes | No | App features | Yes |
| Expenses (other financial info) | Yes | No | App features | Yes |
| Photos, files, voice recordings | Yes | No | App features | Yes |
| Device identifier for notifications | Yes | No | Reminders | Yes |

Encrypted in transit: yes. People can ask for deletion: yes, in the app and at `/account-deletion`.
Supabase and Render process the data on Daynori's behalf, which Google does not count as sharing.

## Permissions to explain in review

- **Exact alarms:** the person asks for an alarm at a set minute, which is a core feature. Play
  reviews this permission. If it is refused, alarms can still ring, but may be late.
- **Microphone:** voice notes the person chooses to record.
- **Notifications:** alarms and reminders.

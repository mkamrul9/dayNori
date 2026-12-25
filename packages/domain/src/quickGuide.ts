/** The first-run walkthrough, shared by web and phone so both teach the same words. */
export interface QuickGuideStep {
  id: 'hello' | 'say' | 'alarm' | 'places' | 'files' | 'ready';
  title: string;
  body: string;
  /** Short lines shown as what you would say, or the names of places. */
  examples: readonly { icon: string; text: string; result: string }[];
}

export const QUICK_GUIDE: readonly QuickGuideStep[] = [
  {
    id: 'hello',
    title: 'Hi, I’m Nori',
    body: 'I live in Daynori and file your day for you. This takes about a minute.',
    examples: [],
  },
  {
    id: 'say',
    title: 'Just tell me',
    body: 'Tap me, then type or talk. One message can hold several things.',
    examples: [
      { icon: 'check-circle', text: 'Buy milk tonight', result: 'Goes to your tasks' },
      { icon: 'wallet', text: 'Spent 250 on lunch', result: 'Goes to your expenses' },
      { icon: 'note', text: 'Note: wifi code is on the fridge', result: 'Goes to your notes' },
    ],
  },
  {
    id: 'alarm',
    title: 'I can wake you up',
    body: 'Say the time and I’ll set it. Allow notifications when asked, or I can’t ring.',
    examples: [
      {
        icon: 'bell',
        text: 'Meeting tomorrow at 10, alarm 9:30',
        result: 'Adds the meeting and rings at 9:30',
      },
    ],
  },
  {
    id: 'places',
    title: 'Everything has one place',
    body: 'Use the bar at the bottom of a phone, or the side of a bigger screen.',
    examples: [
      { icon: 'sun', text: 'Today', result: 'What matters right now' },
      { icon: 'calendar', text: 'Plan', result: 'Tasks, routines and your calendar' },
      { icon: 'library', text: 'Library', result: 'Notes and lists' },
      { icon: 'journal', text: 'Journal', result: 'Your private daily writing' },
    ],
  },
  {
    id: 'files',
    title: 'Papers in your own folders',
    body: 'Open Files, pick a starter folder or make your own. Choose its name, colour and icon.',
    examples: [
      { icon: 'folder', text: 'Government', result: 'ID card, passport, tax papers' },
      { icon: 'lock', text: 'Private', result: 'Anything just for you' },
    ],
  },
  {
    id: 'ready',
    title: 'You’re ready',
    body: 'Every change I make has an Undo. You can replay this guide any time from Settings.',
    examples: [],
  },
];

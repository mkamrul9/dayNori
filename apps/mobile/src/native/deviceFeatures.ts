import { requireOptionalNativeModule } from 'expo';

/**
 * Speech input, exact alarms, and the home-screen widget. The native part lives in
 * modules/daynori-device and exists on Android only; elsewhere every feature reports itself
 * as missing and the interface leaves it out.
 */
export type LaunchAction = 'write' | 'talk';

interface DaynoriDevice {
  isSpeechAvailable(): boolean;
  recognizeSpeech(prompt: string, language: string | null): Promise<string | null>;
  takeLaunchAction(): string | null;
  canRingExactly(): boolean;
  getSystemBars(): { top: number; bottom: number } | null;
  openExactAlarmSettings(): Promise<void>;
  setWidgetSummary(date: string, left: number, nextAlarmAt: number | null): void;
  clearWidget(): void;
  addListener(event: 'onLaunchAction', listener: () => void): { remove(): void };
}

const device = requireOptionalNativeModule<DaynoriDevice>('DaynoriDevice');

const asAction = (value: string | null): LaunchAction | null =>
  value === 'write' || value === 'talk' ? value : null;

export function isSpeechAvailable(): boolean {
  return device?.isSpeechAvailable() ?? false;
}

/** Opens the phone's speech screen. Null when the person cancelled or said nothing. */
export async function listen(): Promise<string | null> {
  const heard = await device?.recognizeSpeech('Tell Nori anything', null);
  return heard?.trim() || null;
}

/** Phones without the native part, such as iPhones, always deliver on time. */
export function canRingExactly(): boolean {
  return device?.canRingExactly() ?? true;
}

/** Space the status and navigation bars cover, or null when the phone cannot say yet. */
export function getSystemBars(): { top: number; bottom: number } | null {
  return device?.getSystemBars() ?? null;
}

/** For status screens: only true when Android has actually granted it. */
export function isExactAlarmGranted(): boolean {
  return device?.canRingExactly() ?? false;
}

export async function openExactAlarmSettings(): Promise<void> {
  await device?.openExactAlarmSettings();
}

/** Calls back when the widget is tapped, including the tap that started the app. */
export function onLaunchAction(listener: (action: LaunchAction) => void): () => void {
  if (!device) return () => undefined;
  // The phone keeps the request until it is taken, so one made during start-up is not lost.
  const take = () => {
    const action = asAction(device.takeLaunchAction());
    if (action) listener(action);
  };
  const subscription = device.addListener('onLaunchAction', take);
  take();
  return () => subscription.remove();
}

export function updateWidget(summary: {
  date: string;
  left: number;
  nextAlarmAt: number | null;
}): void {
  device?.setWidgetSummary(summary.date, summary.left, summary.nextAlarmAt);
}

export function clearWidget(): void {
  device?.clearWidget();
}

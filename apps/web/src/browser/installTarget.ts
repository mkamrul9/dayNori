export type DeviceKind = 'android' | 'apple' | 'computer';

/** The newest published Android build. Update this together with the README link. */
export const ANDROID_DOWNLOAD_URL =
  'https://github.com/mkamrul9/dayNori/releases/download/preview-2026-12-26-files/daynori-preview-arm64.apk';

/** iPads ask for desktop pages, so they are only told apart from a Mac by their touch screen. */
export function detectDevice(userAgent: string, maxTouchPoints: number): DeviceKind {
  if (/android/i.test(userAgent)) return 'android';
  if (/iphone|ipad|ipod/i.test(userAgent)) return 'apple';
  if (/macintosh/i.test(userAgent) && maxTouchPoints > 1) return 'apple';
  return 'computer';
}

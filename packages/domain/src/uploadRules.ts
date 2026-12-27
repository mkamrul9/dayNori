/** Extensions the server accepts; browsers often leave the type empty for these. */
const TYPE_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  pdf: 'application/pdf',
  txt: 'text/plain',
  md: 'text/markdown',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
};

export const UPLOAD_TYPES: readonly string[] = [...new Set(Object.values(TYPE_BY_EXTENSION))];

/** Listing exact types (not image/*) also makes iPhones convert HEIC photos to JPEG. */
export const ACCEPTED_FILES = [
  ...UPLOAD_TYPES,
  ...Object.keys(TYPE_BY_EXTENSION).map((extension) => `.${extension}`),
].join(',');

const MAX_BYTES = 10 * 1024 * 1024;

export function uploadType(file: { name: string; type?: string }): string | null {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  const known = Object.prototype.hasOwnProperty.call(TYPE_BY_EXTENSION, extension)
    ? TYPE_BY_EXTENSION[extension]
    : null;
  if (file.type && Object.values(TYPE_BY_EXTENSION).includes(file.type)) return file.type;
  return known ?? null;
}

/** Why a file cannot be sent, in words the person can act on; null when it can. */
export function uploadProblem(file: { name: string; type?: string; size: number }): string | null {
  if (file.size === 0) return 'This file is empty.';
  if (file.size > MAX_BYTES) return 'This file is over 10 MB.';
  if (!uploadType(file))
    return 'This type can’t be added. Use a photo, PDF, Word, Excel or text file.';
  return null;
}

/** Icon and colour that make a file recognisable in a list. */
export function fileLook(name: string): { icon: string; tone: string } {
  const type = uploadType({ name }) ?? '';
  if (type.startsWith('image/')) return { icon: 'image', tone: 'violet' };
  if (type.startsWith('audio/')) return { icon: 'microphone', tone: 'pink' };
  if (type === 'application/pdf') return { icon: 'file', tone: 'coral' };
  if (type.endsWith('.sheet')) return { icon: 'chart', tone: 'green' };
  return { icon: 'file', tone: 'blue' };
}

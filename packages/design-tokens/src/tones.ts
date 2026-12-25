/**
 * Category tones. Each part of Daynori (and each folder a person makes) has its own colour,
 * so places are recognised at a glance. `ink` meets 4.5:1 on `soft` in both themes.
 */
export const tones = {
  blue: {
    light: { soft: '#E3EDFF', ink: '#1B4FB8', solid: '#2F6BE6' },
    dark: { soft: '#1A3159', ink: '#A9C8FF', solid: '#5C92FF' },
  },
  sun: {
    light: { soft: '#FFF0C4', ink: '#7A4B00', solid: '#FFB91F' },
    dark: { soft: '#3B2D0B', ink: '#FFD877', solid: '#FFC63F' },
  },
  coral: {
    light: { soft: '#FFE6DF', ink: '#A33417', solid: '#FF7A59' },
    dark: { soft: '#43201A', ink: '#FFB7A3', solid: '#FF8D70' },
  },
  green: {
    light: { soft: '#DDF5E6', ink: '#146238', solid: '#2FA866' },
    dark: { soft: '#12331F', ink: '#8FE0B0', solid: '#46BF7D' },
  },
  teal: {
    light: { soft: '#D8F3F3', ink: '#0D5C63', solid: '#1FA3AB' },
    dark: { soft: '#0E3337', ink: '#86DEE2', solid: '#35B7BF' },
  },
  violet: {
    light: { soft: '#ECE6FF', ink: '#5530B8', solid: '#7C5CF0' },
    dark: { soft: '#2B2150', ink: '#CBBBFF', solid: '#957BFA' },
  },
  pink: {
    light: { soft: '#FFE3EF', ink: '#9C1F5B', solid: '#EC5C99' },
    dark: { soft: '#431A2F', ink: '#FFB3D2', solid: '#F277AC' },
  },
  slate: {
    light: { soft: '#E6EBF2', ink: '#3D4C61', solid: '#6B7C95' },
    dark: { soft: '#263242', ink: '#C1CDDD', solid: '#8496B0' },
  },
} as const;

export type ToneName = keyof typeof tones;
export const TONE_NAMES = Object.keys(tones) as ToneName[];

export function toneOf(name: string | null | undefined, fallback: ToneName = 'blue'): ToneName {
  return name && Object.hasOwn(tones, name) ? (name as ToneName) : fallback;
}

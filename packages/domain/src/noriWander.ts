/** Where Nori may stand. `y` is the height above the floor, in pixels. */
export interface Spot {
  x: number;
  y: number;
}

export interface Ledge {
  left: number;
  right: number;
  top: number;
}

export interface Room {
  width: number;
  /** Distance from the top of the window to the floor Nori walks on. */
  floor: number;
  /** Nothing above this line is a place to stand (the app header lives there). */
  ceiling: number;
}

export const NORI_WIDTH = 56;
export const NORI_HEIGHT = 63;
const MARGIN = 8;
const WALK_PIXELS_PER_SECOND = 46;

export function clampX(x: number, width: number): number {
  return Math.max(MARGIN, Math.min(x, Math.max(MARGIN, width - NORI_WIDTH - MARGIN)));
}

/**
 * Picks the next place. Usually a stroll along the floor; sometimes a hop up onto the edge of
 * a card, kept to its end half so the heading beside it stays readable.
 */
export function nextSpot(
  from: Spot,
  room: Room,
  ledges: readonly Ledge[],
  random: () => number = Math.random
): Spot {
  const reachable = ledges.filter(
    (ledge) =>
      ledge.right - ledge.left > NORI_WIDTH * 3 &&
      ledge.top - NORI_HEIGHT > room.ceiling &&
      ledge.top < room.floor - NORI_HEIGHT
  );
  if (from.y === 0 && reachable.length > 0 && random() < 0.45) {
    const ledge = reachable[Math.floor(random() * reachable.length)]!;
    const middle = (ledge.left + ledge.right) / 2;
    const end = ledge.right - NORI_WIDTH - MARGIN;
    return { x: clampX(middle + random() * (end - middle), room.width), y: room.floor - ledge.top };
  }
  return { x: clampX(random() * room.width, room.width), y: 0 };
}

export function travelTime(from: Spot, to: Spot): number {
  if (from.y !== to.y) return 720;
  return Math.max(400, (Math.abs(to.x - from.x) / WALK_PIXELS_PER_SECOND) * 1000);
}

export const NORI_TIPS: readonly string[] = [
  'Tap me and say “meeting tomorrow at 10, alarm 9:30”.',
  'Try “spent 250 on lunch”.',
  'Say “buy milk and call mum tonight”. I’ll file both.',
  'Need a paper? Your folders live in Files.',
];

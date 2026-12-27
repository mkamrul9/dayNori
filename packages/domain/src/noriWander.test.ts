import { describe, expect, it } from 'vitest';
import { clampX, nextSpot, NORI_HEIGHT, NORI_WIDTH, travelTime } from './noriWander.js';

const room = { width: 375, floor: 740, ceiling: 60 };
const card = { left: 16, right: 359, top: 400 };

describe('Nori wandering', () => {
  it('always stays fully inside the screen, even one narrower than Nori', () => {
    for (const roll of [0, 0.2, 0.5, 0.99]) {
      const spot = nextSpot({ x: 0, y: 0 }, room, [], () => roll);
      expect(spot.x).toBeGreaterThanOrEqual(8);
      expect(spot.x + NORI_WIDTH).toBeLessThanOrEqual(room.width - 8);
    }
    expect(clampX(500, 40)).toBe(8);
  });

  it('hops onto the end half of a card and stands on its top edge', () => {
    const spot = nextSpot({ x: 20, y: 0 }, room, [card], () => 0.1);
    expect(spot.y).toBe(room.floor - card.top);
    expect(spot.x).toBeGreaterThan((card.left + card.right) / 2 - 1);
  });

  it('comes back down before climbing again', () => {
    expect(nextSpot({ x: 20, y: 200 }, room, [card], () => 0.1).y).toBe(0);
  });

  it('ignores cards under the header, below the floor, or too small to stand on', () => {
    const bad = [
      { ...card, top: room.ceiling + NORI_HEIGHT - 1 },
      { ...card, top: room.floor - 5 },
      { left: 0, right: 100, top: 400 },
    ];
    expect(nextSpot({ x: 20, y: 0 }, room, bad, () => 0.1).y).toBe(0);
  });

  it('walks at a steady pace but hops quickly', () => {
    expect(travelTime({ x: 0, y: 0 }, { x: 92, y: 0 })).toBe(2000);
    expect(travelTime({ x: 0, y: 0 }, { x: 300, y: 300 })).toBe(720);
  });
});

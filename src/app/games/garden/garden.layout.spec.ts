import { describe, expect, it } from 'vitest';
import { fromRel, toRel, zoneAt, zoneRects } from './garden.layout';

describe('garden.layout', () => {
  const rects = zoneRects(1000, 700);

  it('három zóna balról jobbra, átfedés nélkül', () => {
    expect(rects.meadow.x + rects.meadow.width).toBeLessThan(rects.pond.x);
    expect(rects.pond.x + rects.pond.width).toBeLessThan(rects.hill.x);
    expect(rects.hill.x + rects.hill.width).toBeLessThanOrEqual(1000);
  });

  it('zoneAt a pont alatti zónát adja, a résben és az égen null', () => {
    const c = fromRel(rects.pond, 0.5, 0.5);
    expect(zoneAt(rects, c.x, c.y)).toBe('pond');
    expect(zoneAt(rects, c.x, 10)).toBeNull();
    expect(zoneAt(rects, rects.meadow.x + rects.meadow.width + 1, c.y)).toBeNull();
  });

  it('toRel/fromRel oda-vissza, a szélen beszorítva', () => {
    const p = fromRel(rects.hill, 0.3, 0.7);
    const r = toRel(rects.hill, p.x, p.y);
    expect(r.x).toBeCloseTo(0.3);
    expect(r.y).toBeCloseTo(0.7);
    expect(toRel(rects.hill, -500, 9999)).toEqual({ x: 0.06, y: 0.94 });
  });
});

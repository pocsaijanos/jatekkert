import { FakeClock, PerformanceClock } from './clock';

describe('Clock', () => {
  it('FakeClock csak advance()-re lép', () => {
    const c = new FakeClock(100);
    expect(c.now()).toBe(100);
    c.advance(250);
    expect(c.now()).toBe(350);
  });

  it('FakeClock negatív léptetést nem enged', () => {
    expect(() => new FakeClock().advance(-1)).toThrow();
  });

  it('PerformanceClock monoton', () => {
    const c = new PerformanceClock();
    const a = c.now();
    expect(c.now()).toBeGreaterThanOrEqual(a);
  });
});

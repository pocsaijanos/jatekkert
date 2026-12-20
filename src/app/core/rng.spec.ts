import { SeededRng } from './rng';

describe('SeededRng', () => {
  it('azonos seedből azonos sorozatot ad', () => {
    const a = new SeededRng(42);
    const b = new SeededRng(42);
    expect(Array.from({ length: 5 }, () => a.next())).toEqual(
      Array.from({ length: 5 }, () => b.next()),
    );
  });

  it('eltérő seedből eltérő sorozatot ad', () => {
    expect(new SeededRng(1).next()).not.toEqual(new SeededRng(2).next());
  });

  it('next() a [0, 1) tartományban marad', () => {
    const r = new SeededRng(7);
    for (let i = 0; i < 1000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('int(min, max) zárt intervallumban, mindkét végpontot eléri', () => {
    const r = new SeededRng(3);
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) seen.add(r.int(2, 4));
    expect([...seen].sort()).toEqual([2, 3, 4]);
  });

  it('pick() a tömb egy elemét adja, üres tömbre hibát dob', () => {
    const r = new SeededRng(5);
    expect(['a', 'b', 'c']).toContain(r.pick(['a', 'b', 'c']));
    expect(() => r.pick([])).toThrow();
  });

  it('shuffle() nem módosítja a bemenetet, és permutációt ad', () => {
    const input = [1, 2, 3, 4, 5];
    const out = new SeededRng(9).shuffle(input);
    expect(input).toEqual([1, 2, 3, 4, 5]);
    expect([...out].sort()).toEqual(input);
  });
});

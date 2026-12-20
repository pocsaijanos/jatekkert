/** Seedelhető véletlenforrás. A játéklogika csak ezen át kér véletlent, így tesztben determinisztikus. */
export interface Rng {
  /** Egyenletes eloszlás a [0, 1) tartományban. */
  next(): number;
  /** Egész szám a zárt [min, max] tartományban. */
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
  /** Fisher–Yates; új tömböt ad, a bemenetet nem módosítja. */
  shuffle<T>(items: readonly T[]): T[];
}

/** Mulberry32: kicsi, gyors, 32 bites állapot. Kriptográfiai célra nem való, játékra bőven elég. */
export class SeededRng implements Rng {
  private state: number;

  constructor(seed: number = Date.now()) {
    this.state = seed >>> 0;
  }

  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  int(min: number, max: number): number {
    if (max < min) throw new RangeError(`int(${min}, ${max}): max < min`);
    return min + Math.floor(this.next() * (max - min + 1));
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new RangeError('pick(): üres tömb');
    return items[this.int(0, items.length - 1)]!;
  }

  shuffle<T>(items: readonly T[]): T[] {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) {
      const j = this.int(0, i);
      [out[i], out[j]] = [out[j]!, out[i]!];
    }
    return out;
  }
}

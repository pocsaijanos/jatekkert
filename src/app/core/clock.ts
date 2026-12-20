/** Monoton idő ms-ban. Éles kódban `performance.now()`, tesztben `FakeClock`. */
export interface Clock {
  now(): number;
}

export class PerformanceClock implements Clock {
  now(): number {
    return performance.now();
  }
}

/** Kézzel léptetett óra állapotgép-tesztekhez. */
export class FakeClock implements Clock {
  constructor(private t = 0) {}

  now(): number {
    return this.t;
  }

  advance(ms: number): void {
    if (ms < 0) throw new RangeError('FakeClock.advance(): negatív lépés');
    this.t += ms;
  }
}

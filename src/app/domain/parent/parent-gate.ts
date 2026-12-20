import type { Rng } from '../../core/rng';

/**
 * Szülői kapu: hosszú nyomás után egy összeadás, amit a 4 éves még nem old meg (két egyjegyű szám,
 * tíz fölötti összeg), a felnőtt viszont gondolkodás nélkül. Begépelt válasz, nem választható
 * gombok, hogy találgatással ne lehessen átjutni.
 */
export interface GateQuestion {
  readonly a: number;
  readonly b: number;
}

export const GATE_HOLD_MS = 2000;

export function createGateQuestion(rng: Rng): GateQuestion {
  return { a: rng.int(6, 9), b: rng.int(5, 9) };
}

export function checkGate(q: GateQuestion, answer: string): boolean {
  const n = Number(answer.trim());
  return answer.trim() !== '' && Number.isInteger(n) && n === q.a + q.b;
}

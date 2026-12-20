import { SoundName } from './sound.service';

/** f2: ha meg van adva, a hang f-ről f2-re csúszik. Az idők másodpercben vannak (Web Audio). */
export interface Note {
  readonly f: number;
  readonly f2?: number;
  readonly at: number;
  readonly dur: number;
  readonly peak: number;
  readonly type: 'sine' | 'triangle';
}

/** Tablet-hangszórón is hallható, de nem ijesztő. A tesztek ezt a plafont őrzik. */
export const MAX_PEAK = 0.35;

// Pentaton (G A C D E) alapú hangok, nincs disszonancia. Minta: auto-versenyzo AudioService.
const arp = (
  freqs: number[],
  step: number,
  dur: number,
  peak: number,
  type: Note['type'],
): Note[] => freqs.map((f, i) => ({ f, at: i * step, dur, peak, type }));

export const SOUNDS: Readonly<Record<SoundName, readonly Note[]>> = {
  tap: [{ f: 660, at: 0, dur: 0.12, peak: 0.15, type: 'sine' }],
  // Rágcsálás: három gyors, emelkedő pötty, a végén csilingelés.
  feed: [
    ...arp([523.25, 587.33, 659.25], 0.09, 0.1, 0.18, 'triangle'),
    { f: 1046.5, at: 0.3, dur: 0.35, peak: 0.2, type: 'sine' },
  ],
  // Álmos dúdolás: lassú, mély, halk.
  sleepHum: [
    { f: 261.63, f2: 293.66, at: 0, dur: 0.6, peak: 0.12, type: 'sine' },
    { f: 261.63, at: 0.5, dur: 0.6, peak: 0.1, type: 'sine' },
  ],
  // Nyújtózás: barátságos, lefelé csúszó hang. Szándékosan nem „hibahang”: puha és nem éles.
  stretch: [{ f: 523.25, f2: 329.63, at: 0, dur: 0.55, peak: 0.16, type: 'triangle' }],
  // Kukucs: rövid, felfelé csúszó „bú”.
  peek: [{ f: 392, f2: 784, at: 0, dur: 0.25, peak: 0.2, type: 'sine' }],
  arrive: arp([523.25, 659.25], 0.14, 0.35, 0.2, 'triangle'),
  // Szabálycsere: felfelé, majd lefelé futó dallam, mint egy „hoppá”.
  ruleSwitch: arp([392, 523.25, 659.25, 783.99, 659.25, 523.25], 0.12, 0.3, 0.18, 'sine'),
  reward: arp([523.25, 659.25, 783.99, 1046.5], 0.22, 0.6, 0.25, 'triangle'),
  // Lerakás: puha koppanás és egy csilingelés.
  place: [
    { f: 196, at: 0, dur: 0.15, peak: 0.25, type: 'triangle' },
    { f: 783.99, at: 0.08, dur: 0.35, peak: 0.18, type: 'sine' },
  ],
};

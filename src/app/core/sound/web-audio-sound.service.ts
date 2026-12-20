import { SoundName, SoundService } from './sound.service';
import { Note, SOUNDS } from './sounds';

const ATTACK_S = 0.03;

type AudioSessionNavigator = Navigator & { audioSession?: { type: string } };

/**
 * Szintetizált effekthangok, egyetlen AudioContexttel és master gainnel.
 * Hangfájl nincs: offline sem kell semmit cache-elni, és nincs licenckérdés.
 * Az AudioContext factory-n át jön, így a szolgáltatás böngésző nélkül tesztelhető.
 */
export class WebAudioSoundService implements SoundService {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private enabled = true;
  private readonly ac = new AbortController();

  constructor(
    private readonly ctxFactory: () => AudioContext | null,
    private readonly doc: Document,
  ) {}

  get unlocked(): boolean {
    return this.ctx?.state === 'running';
  }

  async unlock(): Promise<void> {
    try {
      if (!this.ctx) {
        // iOS: 'playback' esetén a némító kapcsoló nem némítja el (Safari 16.4+).
        const nav = this.doc.defaultView?.navigator as AudioSessionNavigator | undefined;
        if (nav?.audioSession) nav.audioSession.type = 'playback';

        this.ctx = this.ctxFactory();
        if (!this.ctx) return;
        this.master = this.ctx.createGain();
        this.master.gain.value = 1;
        this.master.connect(this.ctx.destination);
        // iOS a háttérbe kerülés vagy hívás után 'interrupted' állapotba teheti a contextet.
        // Minden érintés-felengedés (gesztus) alkalom az újraélesztésre.
        this.doc.addEventListener('pointerup', () => this.revive(), { signal: this.ac.signal });
      }
      await this.revive();
    } catch {
      /* hang nélkül is megy a játék */
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  play(name: SoundName): void {
    if (!this.enabled || !this.unlocked) return;
    for (const n of SOUNDS[name]) this.note(n);
  }

  dispose(): void {
    this.ac.abort();
  }

  private async revive(): Promise<void> {
    if (this.ctx && this.ctx.state !== 'running') {
      try {
        await this.ctx.resume();
      } catch {
        /* a következő gesztusnál újra próbáljuk */
      }
    }
  }

  private note(n: Note): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    try {
      const t = ctx.currentTime + n.at;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = n.type;
      osc.frequency.setValueAtTime(n.f, t);
      if (n.f2) osc.frequency.linearRampToValueAtTime(n.f2, t + n.dur * 0.8);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(n.peak, t + ATTACK_S);
      g.gain.exponentialRampToValueAtTime(0.0001, t + n.dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + n.dur + 0.05);
    } catch {
      /* egy elmaradt hang nem baj */
    }
  }
}

import { SOUNDS, MAX_PEAK } from './sounds';
import { SoundName } from './sound.service';
import { WebAudioSoundService } from './web-audio-sound.service';

class FakeParam {
  value = 0;
  setValueAtTime = vi.fn();
  linearRampToValueAtTime = vi.fn();
  exponentialRampToValueAtTime = vi.fn();
}

class FakeCtx {
  state: string = 'suspended';
  currentTime = 0;
  destination = {};
  oscillators: { type: string; frequency: FakeParam }[] = [];
  resume = vi.fn(async () => {
    this.state = 'running';
  });
  createGain() {
    return { gain: new FakeParam(), connect: vi.fn() };
  }
  createOscillator() {
    const o = {
      type: '',
      frequency: new FakeParam(),
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    };
    this.oscillators.push(o);
    return o;
  }
}

const make = (ctx: FakeCtx | null = new FakeCtx()) => {
  const svc = new WebAudioSoundService(() => ctx as unknown as AudioContext, document);
  return { svc, ctx: ctx! };
};

describe('WebAudioSoundService', () => {
  it('unlock előtt nem szól', () => {
    const { svc, ctx } = make();
    svc.play('tap');
    expect(ctx.oscillators).toHaveLength(0);
  });

  it('unlock után a hang minden hangjegyéhez oszcillátort indít', async () => {
    const { svc, ctx } = make();
    await svc.unlock();
    svc.play('reward');
    expect(ctx.resume).toHaveBeenCalled();
    expect(ctx.oscillators).toHaveLength(SOUNDS.reward.length);
  });

  it('kikapcsolva nem szól', async () => {
    const { svc, ctx } = make();
    await svc.unlock();
    svc.setEnabled(false);
    svc.play('tap');
    expect(ctx.oscillators).toHaveLength(0);
  });

  it('AudioContext nélkül (nem támogatott böngésző) csendben működik', async () => {
    const svc = new WebAudioSoundService(() => null, document);
    await expect(svc.unlock()).resolves.toBeUndefined();
    expect(() => svc.play('tap')).not.toThrow();
  });

  it('ha a resume elbukik, nem dob hibát és nem szól', async () => {
    const { svc, ctx } = make();
    ctx.resume.mockRejectedValueOnce(new Error('NotAllowed'));
    await expect(svc.unlock()).resolves.toBeUndefined();
    svc.play('tap');
    expect(ctx.oscillators).toHaveLength(0);
  });

  it('iOS: az „interrupted” contextet a következő pointerup újraéleszti', async () => {
    const { svc, ctx } = make();
    await svc.unlock();
    ctx.state = 'interrupted';
    ctx.resume.mockClear();
    document.dispatchEvent(new Event('pointerup'));
    expect(ctx.resume).toHaveBeenCalledOnce();
    svc.dispose();
  });

  it('dispose() után a pointerup már nem éleszt', async () => {
    const { svc, ctx } = make();
    await svc.unlock();
    svc.dispose();
    ctx.state = 'interrupted';
    ctx.resume.mockClear();
    document.dispatchEvent(new Event('pointerup'));
    expect(ctx.resume).not.toHaveBeenCalled();
  });
});

describe('hangtábla – gyerekbarát invariánsok', () => {
  const names = Object.keys(SOUNDS) as SoundName[];

  it.each(names)('%s: van hangja, puha hullámforma, a hangerő a plafon alatt', (name) => {
    const notes = SOUNDS[name];
    expect(notes.length).toBeGreaterThan(0);
    for (const n of notes) {
      expect(['sine', 'triangle']).toContain(n.type);
      expect(n.peak).toBeGreaterThan(0);
      expect(n.peak).toBeLessThanOrEqual(MAX_PEAK);
      expect(n.dur).toBeGreaterThan(0);
    }
  });

  it('egy hang sem hosszabb 1,5 másodpercnél', () => {
    for (const notes of Object.values(SOUNDS)) {
      const end = Math.max(...notes.map((n) => n.at + n.dur));
      expect(end).toBeLessThanOrEqual(1.5);
    }
  });
});

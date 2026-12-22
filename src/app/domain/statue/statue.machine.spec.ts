import { FakeClock } from '../../core/clock';
import { SeededRng } from '../../core/rng';
import { StatueMachine, StatuePhase, StatueTrialView } from './statue.machine';
import { STATUE_LEVELS } from './statue.types';
import { EMERGE_MS, FeedbackKind } from './trial-runner';

const FRAME = 16;
const TIMING = { startedAt: '2026-12-20T10:00:00Z', durationMs: 90_000 };

function setup(level = 1, showIntro = false, trialCount = 20) {
  const clock = new FakeClock(1000);
  const m = new StatueMachine(STATUE_LEVELS[level - 1]!, new SeededRng(42), clock, {
    showIntro,
    trialCount,
  });
  const phases: StatuePhase[] = [];
  const views: StatueTrialView[] = [];
  const feedback: FeedbackKind[] = [];
  m.events.on('phase', (e) => phases.push(e.phase));
  m.events.on('trial', (v) => views.push(v));
  m.events.on('feedback', (f) => feedback.push(f.kind));
  const step = (ms = FRAME) => {
    clock.advance(ms);
    m.tick(ms);
  };
  /** Léptet, amíg a feltétel igaz nem lesz (biztonsági korláttal). */
  const until = (pred: () => boolean, max = 200_000) => {
    for (let t = 0; t < max && !pred(); t += FRAME) step();
    if (!pred()) throw new Error('until: időtúllépés');
  };
  return { m, clock, phases, views, feedback, step, until };
}

/** Tökéletes játékos: go-ra 400 ms-mal koppint, a többit békén hagyja. */
function playPerfect(s: ReturnType<typeof setup>) {
  let seen = s.views.length;
  s.until(() => {
    if (s.views.length > seen && s.m.trialStep === 'visible') {
      const v = s.views[s.views.length - 1]!;
      seen = s.views.length;
      if (v.stimulus === 'go') {
        s.step(400);
        s.m.tapTarget(s.clock.now());
      }
    }
    if (s.m.phase === 'attention') s.m.continueAfterAttention();
    return s.m.phase === 'done';
  });
}

describe('StatueMachine', () => {
  it('bemutató nélkül egyből a próbák jönnek, és végigmegy 20 próbán → outro → done', () => {
    const s = setup();
    s.m.start();
    playPerfect(s);
    expect(s.phases).toEqual(['trials', 'outro', 'done']);
    const r = s.m.result(TIMING);
    expect(r.trials).toHaveLength(20);
    expect(r.completed).toBe(true);
    expect(r.accuracy).toBe(1);
    expect(r.medianRtMs).toBe(400);
  });

  it('bemutatóval: intro → 4 gyakorló próba (nem kerül a naplóba) → próbák', () => {
    const s = setup(1, true);
    s.m.start();
    playPerfect(s);
    expect(s.phases.slice(0, 3)).toEqual(['intro', 'practice', 'trials']);
    expect(s.views.filter((v) => v.practice)).toHaveLength(4);
    expect(s.m.trials).toHaveLength(20);
  });

  it('az előbukkanás alatti koppintás anticipáció, nem találat, és nincs etetés', () => {
    const s = setup();
    s.m.start();
    s.until(() => s.m.trialStep === 'emerging');
    s.step(EMERGE_MS / 2);
    s.m.tapTarget(s.clock.now());
    s.until(() => s.m.trials.length === 1);
    expect(s.m.trials[0]).toMatchObject({ stimulus: 'go', response: 'anticipation' });
    expect(s.feedback).toEqual(['missed']);
  });

  it('csak az első koppintás számít (tenyér, több ujj)', () => {
    const s = setup();
    s.m.start();
    s.until(() => s.m.trialStep === 'visible');
    s.step(300);
    s.m.tapTarget(s.clock.now());
    s.m.tapTarget(s.clock.now() + 5);
    s.m.tapTarget(s.clock.now() + 10);
    s.until(() => s.m.trials.length === 1);
    expect(s.m.trials[0]!.rtMs).toBe(300);
    expect(s.feedback).toEqual(['feed']);
  });

  it('no-go: a visszatartás „calm”, a koppintás „stretch” (nincs hibahang, csak nyújtózás)', () => {
    const s = setup();
    s.m.start();
    s.until(() => {
      if (s.m.phase === 'attention') s.m.continueAfterAttention();
      return s.views.at(-1)?.stimulus === 'nogo' && s.m.trialStep === 'visible';
    });
    s.m.tapTarget(s.clock.now());
    s.until(() => s.m.trialStep === 'idle');
    expect(s.feedback.at(-1)).toBe('stretch');
    const nogo = s.m.trials.at(-1)!;
    expect(nogo).toMatchObject({ stimulus: 'nogo', response: 'tap' });
  });

  it('3 egymást követő kihagyott go után figyelem-szünet; bármely koppintás folytatja', () => {
    const s = setup();
    s.m.start();
    s.until(() => s.m.phase === 'attention');
    expect(s.m.trials.map((t) => t.response)).toEqual(['none', 'none', 'none']);
    const before = s.views.length;
    s.step(5000);
    expect(s.views.length).toBe(before); // szünetben nem jön új állat
    s.m.tapEmpty(s.clock.now());
    expect(s.m.phase).toBe('trials');
    s.until(() => s.views.length > before);
  });

  it('üres koppintás: csak naplózza', () => {
    const s = setup();
    const empty = vi.fn();
    s.m.events.on('emptyTap', empty);
    s.m.start();
    s.m.tapEmpty(1234);
    expect(empty).toHaveBeenCalledWith({ t: 1234 });
  });

  it('szünet a próba közben: a próba nyom nélkül megszakad, majd ugyanaz a próba újra jön', () => {
    const s = setup();
    s.m.start();
    s.until(() => s.m.trialStep === 'visible');
    const first = s.views[0]!;
    expect(s.m.pause()).toBe(true);
    expect(s.m.trialStep).toBe('idle');
    s.until(() => s.views.length === 2);
    expect(s.views[1]).toMatchObject({ index: first.index, stimulus: first.stimulus });
    expect(s.m.trials).toEqual([]);
  });

  it('szünet a bemutató alatt: nincs mit megszakítani (a jelenet onnan folytatódik)', () => {
    const s = setup(1, true);
    s.m.start();
    s.step(1000);
    expect(s.m.pause()).toBe(false);
  });

  it('szabálycsere (5. szint): félidőben ruleSwitch → 2 gyakorló B próba → folytatás B szabállyal', () => {
    const s = setup(5);
    s.m.start();
    playPerfect(s);
    expect(s.phases).toEqual(['trials', 'ruleSwitch', 'switchPractice', 'trials', 'outro', 'done']);
    const practiceB = s.views.filter((v) => v.practice);
    expect(practiceB.map((v) => [v.ruleSet, v.stimulus])).toEqual([
      ['B', 'go'],
      ['B', 'nogo'],
    ]);
    const r = s.m.result(TIMING);
    expect(r.trials.filter((t) => t.ruleSet === 'B')).toHaveLength(10);
    expect(r.postSwitchAccuracy).toBe(1);
  });

  it('a bokor indexe a bokrok számán belül van', () => {
    const s = setup(4);
    s.m.start();
    playPerfect(s);
    expect(s.views.every((v) => v.bush >= 0 && v.bush < s.m.bushes)).toBe(true);
    expect(s.m.bushes).toBe(4);
  });

  it('félbehagyott kör: completed = false', () => {
    const s = setup();
    s.m.start();
    s.until(() => s.m.trials.length === 2);
    expect(s.m.result(TIMING).completed).toBe(false);
  });
});

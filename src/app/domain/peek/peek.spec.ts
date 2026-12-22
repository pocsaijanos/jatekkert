import { SeededRng } from '../../core/rng';
import { STATUE_LEVELS, StatueTrial } from '../statue/statue.types';
import { GestureProgression, STRUGGLE_HINTS, SWIPE_AFTER_SESSIONS } from './gesture-progression';
import { COOP_OUTRO_MS, HINT_AFTER_MS, LANE_MS, PeekFeedCoop } from './peek-feed.coop';

const trial = (i: number): StatueTrial => ({
  index: i,
  stimulus: 'go',
  ruleSet: 'A',
  shownAt: 0,
  response: 'tap',
  rtMs: 400,
});

describe('PeekFeedCoop', () => {
  const make = (total = 4) => new PeekFeedCoop(STATUE_LEVELS[0]!, new SeededRng(3), total);

  it('revealer → lane → responder: az állat LANE_MS után érkezik', () => {
    const c = make();
    const arrived = vi.fn();
    c.events.on('arrived', arrived);
    const a = c.reveal()!;
    c.tick(LANE_MS - 1);
    expect(arrived).not.toHaveBeenCalled();
    expect(c.laneProgress).toBeGreaterThan(0.99);
    c.tick(1);
    expect(arrived).toHaveBeenCalledWith(a);
  });

  it('egyszerre egy állat: amíg nincs döntés, nem lehet újat felfedni', () => {
    const c = make();
    c.reveal();
    expect(c.canReveal).toBe(false);
    expect(c.reveal()).toBeNull();
    c.tick(LANE_MS);
    c.resolve(trial(0));
    expect(c.canReveal).toBe(true);
  });

  it('érkezés előtt nem lehet dönteni', () => {
    const c = make();
    c.reveal();
    const resolved = vi.fn();
    c.events.on('resolved', resolved);
    c.resolve(trial(0));
    expect(resolved).not.toHaveBeenCalled();
  });

  it('az utolsó döntés után záró jelenet, majd done', () => {
    const c = make(2);
    const outro = vi.fn();
    const done = vi.fn();
    c.events.on('outro', outro);
    c.events.on('done', done);
    for (let i = 0; i < 2; i++) {
      c.reveal();
      c.tick(LANE_MS);
      c.resolve(trial(i));
    }
    expect(outro).toHaveBeenCalledOnce();
    expect(done).not.toHaveBeenCalled();
    c.tick(COOP_OUTRO_MS);
    c.tick(COOP_OUTRO_MS);
    expect(done).toHaveBeenCalledOnce();
    expect(c.canReveal).toBe(false);
  });

  it('5 s tétlenség után egyszer segít (a bokor megmozdul), felfedés után újra számol', () => {
    const c = make();
    const hint = vi.fn();
    c.events.on('hint', hint);
    c.tick(HINT_AFTER_MS - 1);
    expect(hint).not.toHaveBeenCalled();
    c.tick(1);
    c.tick(10_000);
    expect(hint).toHaveBeenCalledOnce();
    expect(c.hints).toBe(1);
  });

  it('amíg az állat úton van, nincs segítés', () => {
    const c = make();
    const hint = vi.fn();
    c.events.on('hint', hint);
    c.reveal();
    c.tick(LANE_MS);
    c.tick(HINT_AFTER_MS * 2);
    expect(hint).not.toHaveBeenCalled();
  });

  it('az állatok go-aránya a báty szintjét követi, pillangó nincs', () => {
    const c = new PeekFeedCoop(STATUE_LEVELS[2]!, new SeededRng(1), 20);
    const stimuli: string[] = [];
    c.events.on('revealed', (a) => stimuli.push(a.stimulus));
    for (let i = 0; i < 20; i++) {
      c.reveal();
      c.tick(LANE_MS);
      c.resolve(trial(i));
    }
    expect(stimuli.filter((s) => s === 'go')).toHaveLength(15);
    expect(stimuli.every((s) => s === 'go' || s === 'nogo')).toBe(true);
  });
});

describe('GestureProgression', () => {
  const g = new GestureProgression();
  const done = (level: number, hints = 0) => ({ level, completed: true, hints });

  it('kezdetben koppintás', () => {
    expect(g.next([])).toBe('tap');
  });

  it(`${SWIPE_AFTER_SESSIONS} befejezett koppintásos kör után söprés`, () => {
    expect(g.next(Array.from({ length: SWIPE_AFTER_SESSIONS - 1 }, () => done(0)))).toBe('tap');
    expect(g.next(Array.from({ length: SWIPE_AFTER_SESSIONS }, () => done(0)))).toBe('swipe');
  });

  it('söprésnél marad, ha megy', () => {
    expect(g.next([done(1, 1)])).toBe('swipe');
  });

  it('ha a söprés nehéz (sok segítés), csendben visszaáll koppintásra', () => {
    expect(g.next([done(1, STRUGGLE_HINTS)])).toBe('tap');
  });

  it('a félbehagyott kör nem számít', () => {
    expect(
      g.next([...Array.from({ length: 4 }, () => done(0)), { level: 0, completed: false }]),
    ).toBe('tap');
  });
});

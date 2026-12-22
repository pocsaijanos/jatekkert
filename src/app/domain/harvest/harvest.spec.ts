import { SeededRng } from '../../core/rng';
import { COOP_OUTRO_MS, LANE_MS } from '../coop/lane-coop';
import { HarvestDifficulty } from '../difficulty/harvest-difficulty';
import { harvestRound } from '../testing/results';
import {
  HARVEST_FRUITS,
  HARVEST_SWITCH_MS,
  HarvestCoop,
  SORT_HELP_AFTER_MS,
  sortMetrics,
} from './harvest.coop';
import { generateFruits } from './harvest.sequence';
import { FRUIT_COLORS, FRUIT_SHAPES, HARVEST_LEVELS } from './harvest.types';

const LAST = HARVEST_LEVELS.at(-1)!;

describe('generateFruits', () => {
  it.each(HARVEST_LEVELS)(
    '$level. szint: a kosár a szabályból következik, egyenletesen',
    (level) => {
      for (let seed = 1; seed <= 20; seed++) {
        const fruits = generateFruits(level, new SeededRng(seed), HARVEST_FRUITS);
        expect(fruits.map((f) => f.id)).toEqual([...Array(HARVEST_FRUITS).keys()]);
        for (const f of fruits)
          expect(f.basket).toBe(
            f.rule === 'color' ? FRUIT_COLORS.indexOf(f.color) : FRUIT_SHAPES.indexOf(f.shape),
          );
        for (let b = 0; b < level.baskets; b++)
          expect(fruits.filter((f) => f.basket === b)).toHaveLength(HARVEST_FRUITS / level.baskets);
        expect([...new Set(fruits.map((f) => f.rule))]).toEqual([...level.rules]);
      }
    },
  );

  it('könnyű szinten a szín és a forma együtt jár, kevertnél nem', () => {
    const same = (i: number) =>
      generateFruits(HARVEST_LEVELS[i]!, new SeededRng(5), 12).every(
        (f) => FRUIT_COLORS.indexOf(f.color) === FRUIT_SHAPES.indexOf(f.shape),
      );
    expect(same(0)).toBe(true);
    expect(same(1)).toBe(true);
    expect(same(2)).toBe(false);
  });
});

describe('HarvestCoop', () => {
  const make = (level = HARVEST_LEVELS[0]!, showIntro = false, total = 4) => {
    const c = new HarvestCoop(level, new SeededRng(3), { showIntro, total });
    const log: string[] = [];
    for (const e of ['sorted', 'returned', 'help', 'ruleSwitch'] as const)
      c.sorting.on(e, () => log.push(e));
    const drop = () => {
      const f = c.reveal()!;
      c.tick(LANE_MS);
      return f;
    };
    return { c, log, drop };
  };

  it('a jó kosár után jöhet a következő gyümölcs', () => {
    const { c, log, drop } = make();
    const f = drop();
    c.tick(1500);
    expect(c.place(f.basket)).toBe(true);
    expect(log).toEqual(['sorted']);
    expect(c.trials).toEqual([{ rule: 'color', misses: 0, timeMs: 1500 }]);
    expect(c.canReveal).toBe(true);
  });

  it('megérkezés előtt nem lehet kosárba tenni', () => {
    const { c } = make();
    const f = c.reveal()!;
    expect(c.place(f.basket)).toBe(false);
    expect(c.trials).toEqual([]);
  });

  it('másik kosárnál visszagurul, a második után segít, és a gyümölcs megmarad', () => {
    const { c, log, drop } = make();
    const f = drop();
    expect(c.place(1 - f.basket)).toBe(false);
    expect(log).toEqual(['returned']);
    c.place(1 - f.basket);
    expect(log).toEqual(['returned', 'returned', 'help']);
    expect(c.canReveal).toBe(false);
    expect(c.place(f.basket)).toBe(true);
    expect(c.trials[0]!.misses).toBe(2);
  });

  it('tétlenségnél ismételten segít, de húzás közben nem', () => {
    const { c, log, drop } = make();
    drop();
    c.tick(SORT_HELP_AFTER_MS - 1);
    c.activity();
    c.tick(SORT_HELP_AFTER_MS - 1);
    expect(log).toEqual([]);
    c.tick(1);
    c.tick(SORT_HELP_AFTER_MS);
    expect(log).toEqual(['help', 'help']);
  });

  it('bemutatónál az első gyümölcsnél rögtön megmutatja a húzást', () => {
    const { c, log, drop } = make(HARVEST_LEVELS[0]!, true);
    c.place(drop().basket);
    c.place(drop().basket);
    expect(log).toEqual(['help', 'sorted', 'sorted']);
  });

  it('szabálycsere félidőben: szünet, utána az új szabály bemutatása', () => {
    const { c, log, drop } = make(LAST);
    c.place(drop().basket);
    c.place(drop().basket);
    expect(log).toEqual(['sorted', 'sorted', 'ruleSwitch']);
    expect(c.canReveal).toBe(false);
    c.tick(HARVEST_SWITCH_MS);
    const f = drop();
    expect(f.rule).toBe('shape');
    expect(log.at(-1)).toBe('help');
  });

  it('az utolsó gyümölcs után záró jelenet, majd vége', () => {
    const { c, drop } = make(HARVEST_LEVELS[0]!, false, 2);
    const done = vi.fn();
    c.events.on('done', done);
    c.place(drop().basket);
    c.place(drop().basket);
    expect(c.isDone).toBe(true);
    c.tick(COOP_OUTRO_MS - 1);
    expect(done).not.toHaveBeenCalled();
    c.tick(1);
    expect(done).toHaveBeenCalledOnce();
  });
});

describe('sortMetrics', () => {
  const t = (misses: number, timeMs = 1000, rule: 'color' | 'shape' = 'color') => ({
    rule,
    misses,
    timeMs,
  });

  it('elsőre jó arány, medián; csere utáni arány csak szabálycserénél', () => {
    expect(sortMetrics([t(0, 900), t(1, 3000), t(0, 1200), t(2, 5000)])).toEqual({
      accuracy: 0.5,
      medianMs: 3000,
    });
    expect(sortMetrics([t(0), t(0), t(1, 1000, 'shape'), t(0, 1000, 'shape')])).toMatchObject({
      accuracy: 0.75,
      postSwitchAccuracy: 0.5,
    });
  });

  it('üres (félbehagyott) körre is ad értéket', () => {
    expect(sortMetrics([])).toEqual({ accuracy: 0, medianMs: 0 });
  });
});

describe('HarvestDifficulty', () => {
  const d = new HarvestDifficulty();

  it('két jó kör után fel, nehéz kör után le', () => {
    expect(d.next(1, [harvestRound({ accuracy: 0.84 }), harvestRound()])).toBe(2);
    expect(d.next(1, [harvestRound({ accuracy: 0.7 }), harvestRound()])).toBe(1);
    expect(d.next(3, [harvestRound({ level: 3, accuracy: 0.5 })])).toBe(2);
  });
});

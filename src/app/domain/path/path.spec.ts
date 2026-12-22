import { describe, expect, it } from 'vitest';
import { FakeClock } from '../../core/clock';
import { SeededRng } from '../../core/rng';
import { Box, PATH_STEP_PX, Point, resample } from './path.geometry';
import { PATH_OUTRO_MS, PathRound } from './path.round';
import { PathTracer } from './path-tracer';
import { pickRoutes } from './path.routes';
import { routePoints } from './path.shapes';
import {
  FLIPPABLE,
  PATHS_PER_ROUND,
  PATH_LEVELS,
  PATH_SHAPES,
  PathRoute,
  PathShape,
  PathTrace,
} from './path.types';

const BOX: Box = { x: 100, y: 100, width: 800, height: 450 };
const pathPoints = (shape: PathShape, box: Box) => routePoints({ shape, flipped: false }, box);
/** Minden forma, és ahol lehet, fejjel lefelé is. */
const ROUTES = PATH_SHAPES.flatMap((shape): (PathRoute & { name: string })[] => [
  { name: shape, shape, flipped: false },
  ...(FLIPPABLE.has(shape) ? [{ name: `${shape} fordítva`, shape, flipped: true }] : []),
]);

describe('pathPoints', () => {
  it.each(ROUTES)('$name: a dobozban marad, és egyenletesen mintavételezett', (route) => {
    const pts = routePoints(route, BOX);
    expect(pts.length).toBeGreaterThan(50);
    for (const p of pts) {
      expect(p.x).toBeGreaterThanOrEqual(BOX.x - 1);
      expect(p.x).toBeLessThanOrEqual(BOX.x + BOX.width + 1);
      expect(p.y).toBeGreaterThanOrEqual(BOX.y - 1);
      expect(p.y).toBeLessThanOrEqual(BOX.y + BOX.height + 1);
    }
    for (let i = 1; i < pts.length - 1; i++) {
      const d = Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
      expect(d).toBeLessThanOrEqual(PATH_STEP_PX + 0.01);
    }
  });

  it.each(PATH_SHAPES)(
    '%s: a kezdő- és a végpont nem esik egybe (a ház nem takarja a katicát)',
    (shape) => {
      const pts = pathPoints(shape, BOX);
      const a = pts[0]!;
      const b = pts.at(-1)!;
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(100);
    },
  );

  it('spirál: a szomszédos menetek távolabb vannak, mint az 5. szint útszélessége', () => {
    const pts = pathPoints('spiral', BOX);
    const width = PATH_LEVELS[4]!.widthPt;
    // Ívhosszban messzi (más menet), térben közeli pontpárok keresése.
    const far = Math.ceil(300 / PATH_STEP_PX);
    let min = Infinity;
    for (let i = 0; i < pts.length; i += 3)
      for (let j = i + far; j < pts.length; j += 3)
        min = Math.min(min, Math.hypot(pts[i]!.x - pts[j]!.x, pts[i]!.y - pts[j]!.y));
    expect(min).toBeGreaterThan(width);
  });

  it('resample: a végpont megmarad', () => {
    const r = resample(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 13 },
      ],
      5,
    );
    expect(r[0]).toEqual({ x: 0, y: 0 });
    expect(r.at(-1)).toEqual({ x: 10, y: 13 });
  });
});

function tracer(shape: PathShape = 'line', listener = {}) {
  const clock = new FakeClock();
  const pts = pathPoints(shape, BOX);
  const t = new PathTracer(shape, pts, clock, 50, 70, listener);
  return { t, pts, clock };
}

/** Ujjhúzás a középvonal mentén, `offset` px eltolással. */
function drag(t: PathTracer, pts: readonly Point[], from: number, to: number, offset = 0, id = 1) {
  for (let i = from; i <= to; i += 3) t.move(id, { x: pts[i]!.x, y: pts[i]!.y + offset });
}

describe('PathTracer', () => {
  it('csak a katica közelében lehet megfogni', () => {
    const { t, pts } = tracer();
    expect(t.down(1, { x: pts[0]!.x + 200, y: pts[0]!.y })).toBe(false);
    expect(t.down(1, { x: pts[0]!.x + 40, y: pts[0]!.y + 30 })).toBe(true);
    expect(t.dragging).toBe(true);
  });

  it('végigvezetve hazaér, és méri az időt és az eltérést', () => {
    const arrived: PathTrace[] = [];
    const { t, pts, clock } = tracer('wave', { arrived: (tr: PathTrace) => arrived.push(tr) });
    t.down(1, pts[0]!);
    clock.advance(3000);
    drag(t, pts, 0, pts.length - 1, 25);
    t.move(1, pts.at(-1)!);
    expect(t.done).toBe(true);
    expect(arrived).toHaveLength(1);
    expect(arrived[0]!.durationMs).toBe(3000);
    expect(arrived[0]!.stops).toBe(0);
    expect(arrived[0]!.meanDeviation).toBeGreaterThan(0.3);
    expect(arrived[0]!.meanDeviation).toBeLessThan(0.6);
  });

  it('ha az ujj lecsúszik az útról, a katica megáll, és onnan lehet folytatni', () => {
    let stopped = 0;
    const { t, pts } = tracer('line', { stopped: () => stopped++ });
    t.down(1, pts[0]!);
    drag(t, pts, 0, 60);
    const at = t.index;
    t.move(1, { x: pts[63]!.x, y: pts[63]!.y + 200 });
    expect(stopped).toBe(1);
    expect(t.dragging).toBe(false);
    expect(t.index).toBe(at); // nincs visszaesés
    t.move(1, pts[80]!); // elengedve nem mozdul
    expect(t.index).toBe(at);
    expect(t.down(2, t.position)).toBe(true);
    drag(t, pts, at, at + 30, 0, 2);
    expect(t.index).toBeGreaterThan(at);
    expect(t.trace().stops).toBe(1);
  });

  it('rövid kitérőnél (kanyarlevágás) a katica vár, nem áll meg', () => {
    let stopped = 0;
    const { t, pts, clock } = tracer('line', { stopped: () => stopped++ });
    t.down(1, pts[0]!);
    drag(t, pts, 0, 30);
    clock.advance(16);
    t.move(1, { x: pts[33]!.x, y: pts[33]!.y + 100 }); // 2× fél szélesség: türelmi zóna
    clock.advance(100);
    t.move(1, pts[36]!);
    expect(stopped).toBe(0);
    expect(t.dragging).toBe(true);
    expect(t.index).toBeGreaterThan(30);
  });

  it('tartós kitérőnél a türelmi idő után megáll', () => {
    let stopped = 0;
    const { t, pts, clock } = tracer('line', { stopped: () => stopped++ });
    t.down(1, pts[0]!);
    drag(t, pts, 0, 30);
    for (let i = 0; i < 25; i++) {
      clock.advance(16);
      t.move(1, { x: pts[30]!.x, y: pts[30]!.y + 100 });
    }
    expect(stopped).toBe(1);
    expect(t.dragging).toBe(false);
  });

  it.each(ROUTES)('$name: kanyarlevágó ujjal is hazaér, megállás nélkül', (route) => {
    const pts = routePoints(route, BOX);
    const clock = new FakeClock();
    // A szigorúbb eset: a legnehezebb szint keskeny útja.
    const t = new PathTracer(route.shape, pts, clock, PATH_LEVELS.at(-1)!.widthPt / 2, 70, {});
    // Az ujj a középvonal mozgóátlaga (±150 px): levágja a kanyarokat.
    const k = 25;
    t.down(1, pts[0]!);
    for (let i = 0; i < pts.length; i += 5) {
      let sx = 0;
      let sy = 0;
      let n = 0;
      for (let j = Math.max(0, i - k); j <= Math.min(pts.length - 1, i + k); j++) {
        sx += pts[j]!.x;
        sy += pts[j]!.y;
        n++;
      }
      clock.advance(16);
      t.move(1, { x: sx / n, y: sy / n });
    }
    t.move(1, pts.at(-1)!);
    expect(t.trace().stops).toBe(0);
    expect(t.done).toBe(true);
  });

  it('a ház közelében már hazaér (nem kell a pont végéig húzni)', () => {
    const { t, pts } = tracer();
    t.down(1, pts[0]!);
    drag(t, pts, 0, pts.length - 5);
    expect(t.done).toBe(true);
  });

  it('a felemelt ujj nem számít megállásnak', () => {
    const { t, pts } = tracer();
    t.down(1, pts[0]!);
    drag(t, pts, 0, 30);
    t.up(1);
    expect(t.dragging).toBe(false);
    expect(t.trace().stops).toBe(0);
  });

  it('nem lehet előreugrani: a távoli pont lecsúszásnak számít', () => {
    const { t, pts } = tracer();
    t.down(1, pts[0]!);
    t.move(1, pts.at(-1)!);
    expect(t.done).toBe(false);
    expect(t.index).toBe(0);
  });

  it.each(['loop', 'loops', 'eight'] as const)(
    '%s: a kereszteződésnél nem ugrik át a másik ágra',
    (shape) => {
      const { t, pts } = tracer(shape);
      t.down(1, pts[0]!);
      // A kereszteződésig vezetjük, aztán a hurkon végig: a katica index szerint folyamatosan halad.
      let prev = 0;
      for (let i = 0; i < pts.length; i += 3) {
        t.move(1, pts[i]!);
        expect(t.index).toBeGreaterThanOrEqual(prev);
        // Ágváltás nincs: kis lépések; a ház közelében a hazaérés a végpontra igazít.
        if (!t.done) expect(t.index - prev).toBeLessThanOrEqual(6);
        prev = t.index;
      }
      t.move(1, pts.at(-1)!);
      expect(t.done).toBe(true);
    },
  );

  it('átméretezéskor arányosan a helyén marad, a mérések megmaradnak', () => {
    const { t, pts } = tracer();
    t.down(1, pts[0]!);
    drag(t, pts, 0, Math.floor(pts.length / 2));
    const p = t.progress;
    t.reshape(pathPoints('line', { x: 0, y: 0, width: 400, height: 300 }));
    expect(t.progress).toBeCloseTo(p, 1);
    expect(t.dragging).toBe(false);
  });

  it('a visszafordulásokat számolja, a remegést nem', () => {
    const { t, pts } = tracer();
    t.down(1, pts[0]!);
    drag(t, pts, 0, 40);
    t.move(1, pts[38]!); // remegés
    t.move(1, pts[41]!);
    t.move(1, pts[30]!); // valódi visszafordulás
    drag(t, pts, 30, 60);
    expect(t.trace().reversals).toBe(1);
  });
});

describe('pickRoutes', () => {
  it.each(PATH_LEVELS)(
    '$level. szint: bemelegítő, utána a készletből, ismétlés nélkül',
    (level) => {
      const seen = new Set<string>();
      for (let seed = 1; seed <= 100; seed++) {
        const routes = pickRoutes(level, new SeededRng(seed));
        const shapes = routes.map((r) => r.shape);
        expect(new Set(shapes).size).toBe(PATHS_PER_ROUND);
        expect(level.warmup).toContain(shapes[0]);
        for (const s of shapes.slice(1)) expect(level.pool).toContain(s);
        for (const r of routes) if (r.flipped) expect(FLIPPABLE.has(r.shape)).toBe(true);
        seen.add(JSON.stringify(routes));
      }
      expect(seen.size).toBeGreaterThan(80);
    },
  );

  it('minden forma előfordul valamelyik szinten', () => {
    const used = new Set(PATH_LEVELS.flatMap((l) => [...l.warmup, ...l.pool]));
    expect([...used].sort()).toEqual([...PATH_SHAPES].sort());
  });
});

describe('PathRound', () => {
  const trace = (shape: PathShape, dev = 0.3, stops = 0): PathTrace => ({
    shape,
    durationMs: 10_000,
    stops,
    meanDeviation: dev,
    reversals: 0,
  });

  it('bemutató, 5 útvonal sorban, kifutó, kész', () => {
    const routes = pickRoutes(PATH_LEVELS[0]!, new SeededRng(1));
    const r = new PathRound(1, routes, { showIntro: true });
    const paths: PathRoute[] = [];
    const phases: string[] = [];
    r.events.on('path', (p) => paths.push(p.route));
    r.events.on('phase', (p) => phases.push(p.phase));
    r.start();
    expect(r.phase).toBe('intro');
    r.tick(4000);
    for (let i = 0; i < 5; i++) {
      expect(r.phase).toBe('tracing');
      r.arrived(trace(r.route.shape));
      r.tick(2000);
    }
    r.tick(PATH_OUTRO_MS);
    expect(paths).toEqual(routes);
    expect(phases.at(-1)).toBe('done');
    const res = r.result({ startedAt: '2026-12-21T10:00:00Z', durationMs: 90_000 });
    expect(res.completed).toBe(true);
    expect(res.traces).toHaveLength(5);
    expect(res.meanDeviation).toBe(0.3);
  });

  it('tétlenségnél súg, aktivitásnál nem', () => {
    const r = new PathRound(1, pickRoutes(PATH_LEVELS[0]!, new SeededRng(1)), { showIntro: false });
    let hints = 0;
    r.events.on('hint', () => hints++);
    r.start();
    r.tick(5000);
    r.activity();
    r.tick(5000);
    expect(hints).toBe(0);
    r.tick(1500);
    expect(hints).toBe(1);
  });

  it('félbehagyott kör: nem befejezett, a meglévő mérésekkel', () => {
    const r = new PathRound(1, pickRoutes(PATH_LEVELS[0]!, new SeededRng(1)), { showIntro: false });
    r.start();
    r.arrived(trace('line', 0.2, 1));
    const res = r.result({ startedAt: 'x', durationMs: 1000 });
    expect(res.completed).toBe(false);
    expect(res.stops).toBe(1);
  });
});

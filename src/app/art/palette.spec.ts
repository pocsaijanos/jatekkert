import { contrast } from './contrast';
import {
  ANIMALS,
  BUSH,
  BUTTERFLY_WING,
  LADYBUG,
  LADYBUG_HOME,
  LEAF_DONE,
  LEAF_TODO,
} from './figures';
import { BASKET_BACK, BASKET_FRONT, TREE, bench, fruitFigure } from './orchard';
import { ColorName, PALETTE as C, applyPalette } from './palette';

/** WCAG 2.1 AA: szöveg 4,5:1 (1.4.3), grafikus elem 3:1 (1.4.11). */
const TEXT = 4.5;
const GRAPHIC = 3;
const BACKDROPS: ColorName[] = ['sky', 'hillFar', 'hillMid', 'ground'];

describe('kontraszt (WCAG AA)', () => {
  it('ismert érték: fekete–fehér 21:1', () => {
    expect(contrast(0, 0xffffff)).toBeCloseTo(21, 5);
  });

  it.each(BACKDROPS)('minden figura sziluettje ≥ 3:1 a háttérrétegen: %s', (bg) => {
    const figures = {
      ...Object.fromEntries(Object.entries(ANIMALS).map(([k, a]) => [k, a.body])),
      BUSH,
      BUTTERFLY_WING,
      LEAF_DONE,
      LEAF_TODO,
      TREE,
      BENCH: bench(500, 100),
      BASKET: [...BASKET_BACK, ...BASKET_FRONT],
      APPLE: fruitFigure('apple', 'coral'),
      PEAR: fruitFigure('pear', 'honey'),
      CHERRY: fruitFigure('cherry', 'lilac'),
    };
    for (const [name, figure] of Object.entries(figures))
      // A sziluettet az árnyékot vető rétegek adják (a jelölőnél az egyetlen réteg).
      for (const l of figure.filter((x) => x.cast || figure.length === 1))
        expect(contrast(l.fill!, C[bg]), `${name} / ${bg}`).toBeGreaterThanOrEqual(GRAPHIC);
    // A katicát a szegélye, a házát a fala és a teteje választja el a háttértől.
    expect(contrast(LADYBUG[0]!.fill!, C[bg])).toBeGreaterThanOrEqual(GRAPHIC);
    for (const l of LADYBUG_HOME.slice(0, 2))
      expect(contrast(l.fill!, C[bg])).toBeGreaterThanOrEqual(GRAPHIC);
  });

  it.each<[string, ColorName, ColorName, number]>([
    ['út a réten', 'creamShade', 'ground', GRAPHIC],
    ['út a dombon', 'creamShade', 'hillMid', GRAPHIC],
    ['középvonal az úton', 'brown', 'creamShade', GRAPHIC],
    ['katica az úton', 'red', 'creamShade', GRAPHIC],
    ['korall gyümölcs a lombfészekben', 'coral', 'action', GRAPHIC],
    ['méz gyümölcs a lombfészekben', 'honey', 'action', GRAPHIC],
    ['lila gyümölcs a lombfészekben', 'lilac', 'action', GRAPHIC],
    ['lombfészek a fán', 'action', 'leaf', GRAPHIC],
    ['pötty a mézszínen', 'brown', 'honey', GRAPHIC],
    ['csík a lilán', 'mouth', 'lilac', GRAPHIC],
    ['kosárcímke', 'ink', 'tan', GRAPHIC],
    ['korall folt a címkén', 'coral', 'ink', GRAPHIC],
    ['méz folt a címkén', 'honey', 'ink', GRAPHIC],
    ['lila folt a címkén', 'lilac', 'ink', GRAPHIC],
    ['sziluett a címkén', 'cream', 'ink', GRAPHIC],
    ['szem a krémen', 'ink', 'cream', GRAPHIC],
    ['szem a macin', 'ink', 'tan', GRAPHIC],
    ['száj a krémen', 'mouth', 'cream', GRAPHIC],
    ['lejátszás-jel', 'action', 'cream', GRAPHIC],
    ['zzz az égen', 'cream', 'sky', GRAPHIC],
    ['mezőkeret', 'line', 'cream', GRAPHIC],
    ['szöveg', 'ink', 'cream', TEXT],
    ['halvány szöveg', 'muted', 'cream', TEXT],
    ['link', 'action', 'cream', TEXT],
    ['gombfelirat', 'cream', 'action', TEXT],
    ['másodlagos gomb', 'ink', 'creamShade', TEXT],
    ['szöveg a háttéren', 'cream', 'hillMid', TEXT],
  ])('%s: %s / %s', (_n, a, b, min) => {
    expect(contrast(C[a], C[b])).toBeGreaterThanOrEqual(min);
  });

  it('a paletta CSS-változóként is elérhető', () => {
    const el = document.createElement('div');
    applyPalette(el);
    expect(el.style.getPropertyValue('--jk-hill-far')).toBe('#1d4f57');
  });
});

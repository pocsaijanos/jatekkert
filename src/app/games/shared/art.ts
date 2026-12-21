import { Container, Graphics, Text } from 'pixi.js';

/**
 * Kódban rajzolt, vektoros figurák (nincs asset). A figurák talppontja (0, 0), felfelé nőnek.
 * Az ingerek sziluettben is különböznek (hosszú fül ↔ kerek fül ↔ tüskék), nem csak színben.
 */

export const INK = 0x3d4a3a;
/**
 * Sziluett-kontúr (WCAG 1.4.11: grafikus elem ≥ 3:1 a háttérhez). Az INK minden használt háttéren
 * (ég, rét, tópart, domb, Szobor-rét) 5:1 fölött van, így a világos figurák sem olvadnak bele.
 */
const OUTLINE = { width: 5, color: INK } as const;
const ITEM_OUTLINE = { width: 3, color: INK } as const;
export type AnimalKind = 'bunny' | 'bear' | 'hedgehog';

export interface AnimalFigure {
  readonly root: Container;
  readonly body: Container;
  setAwake(awake: boolean): void;
  /** A találati kör középpontja és sugara, a root-hoz képest. */
  readonly hit: { readonly x: number; readonly y: number; readonly r: number };
}

function eyes(g: Graphics, y: number, dx: number, awake: boolean): void {
  for (const x of [-dx, dx]) {
    if (awake) {
      g.circle(x, y, 6).fill(INK);
      g.circle(x + 2, y - 2, 2).fill(0xffffff);
    } else {
      g.moveTo(x - 7, y)
        .quadraticCurveTo(x, y + 6, x + 7, y)
        .stroke({ width: 3, color: INK, cap: 'round' });
    }
  }
}

function mouth(g: Graphics, y: number, open: boolean): void {
  if (open) g.ellipse(0, y, 7, 6).fill(0x8a3d3d);
  else
    g.moveTo(-6, y)
      .quadraticCurveTo(0, y + 5, 6, y)
      .stroke({ width: 2.5, color: INK, cap: 'round' });
}

export function createAnimal(kind: AnimalKind): AnimalFigure {
  const root = new Container();
  const body = new Container();
  const base = new Graphics();
  const face = new Graphics();
  body.addChild(base, face);
  root.addChild(body);

  let draw: (awake: boolean) => void;
  if (kind === 'bunny') {
    base
      .ellipse(-18, -178, 12, 38)
      .fill(0xe9e4e0)
      .stroke(OUTLINE)
      .ellipse(-18, -178, 6, 28)
      .fill(0xf2b8c6);
    base
      .ellipse(18, -178, 12, 38)
      .fill(0xe9e4e0)
      .stroke(OUTLINE)
      .ellipse(18, -178, 6, 28)
      .fill(0xf2b8c6);
    base.ellipse(0, -55, 46, 55).fill(0xe9e4e0).stroke(OUTLINE);
    base.circle(0, -122, 40).fill(0xf3efec).stroke(OUTLINE);
    base.circle(0, -108, 6).fill(0xf2b8c6);
    draw = (awake) => {
      face.clear();
      eyes(face, -126, 15, awake);
      mouth(face, -96, awake);
    };
  } else if (kind === 'bear') {
    base.circle(-32, -152, 15).fill(0x8c5a3c).stroke(OUTLINE);
    base.circle(32, -152, 15).fill(0x8c5a3c).stroke(OUTLINE);
    base.circle(-32, -152, 7).fill(0xd9a67e).circle(32, -152, 7).fill(0xd9a67e);
    base.ellipse(0, -55, 55, 57).fill(0xa9744f).stroke(OUTLINE);
    base.circle(0, -118, 44).fill(0xb98259).stroke(OUTLINE);
    base.ellipse(0, -102, 20, 15).fill(0xe8c9a5);
    base.ellipse(0, -110, 7, 5).fill(INK);
    draw = (awake) => {
      face.clear();
      eyes(face, -128, 17, awake);
      mouth(face, -94, awake);
    };
  } else {
    const spikes: number[] = [];
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI + (i / 12) * Math.PI;
      const r = i % 2 ? 78 : 62;
      spikes.push(Math.cos(a) * r, -50 + Math.sin(a) * r);
    }
    base.poly(spikes).fill(0x6b5644).stroke(OUTLINE);
    base.ellipse(0, -45, 60, 45).fill(0x6b5644);
    base.ellipse(38, -50, 34, 28).fill(0xd8c2a8).stroke(OUTLINE);
    base.circle(70, -52, 6).fill(INK);
    draw = (awake) => {
      face.clear();
      eyes(face, -62, 9, awake);
      face.position.set(34, 0);
    };
  }
  draw(true);
  return {
    root,
    body,
    setAwake: draw,
    hit: kind === 'hedgehog' ? { x: 0, y: -55, r: 95 } : { x: 0, y: -100, r: 105 },
  };
}

export function createBush(width = 200, height = 120): Graphics {
  const g = new Graphics();
  const w = width / 2;
  g.ellipse(0, -height * 0.35, w, height * 0.45).fill(0x6f9a5d);
  g.circle(-w * 0.5, -height * 0.55, height * 0.42).fill(0x7fa56b);
  g.circle(w * 0.45, -height * 0.6, height * 0.4).fill(0x7fa56b);
  g.circle(0, -height * 0.75, height * 0.36).fill(0x8fb878);
  return g;
}

export function createCarrot(): Graphics {
  const g = new Graphics();
  g.poly([-10, -40, 10, -40, 0, 10]).fill(0xf29a4a);
  g.ellipse(-6, -48, 5, 12).fill(0x7fa56b).ellipse(6, -48, 5, 12).fill(0x7fa56b);
  return g;
}

export function createButterfly(): Container {
  const c = new Container();
  const left = new Graphics()
    .ellipse(-22, -14, 22, 18)
    .fill(0xf2b8c6)
    .ellipse(-16, 14, 14, 12)
    .fill(0xb7a6e0);
  const right = new Graphics()
    .ellipse(22, -14, 22, 18)
    .fill(0xf2b8c6)
    .ellipse(16, 14, 14, 12)
    .fill(0xb7a6e0);
  const body = new Graphics().roundRect(-4, -24, 8, 46, 4).fill(INK);
  c.addChild(left, right, body);
  return c;
}

/** Mutató kéz a vizuális utasításhoz (a beszéd helyett). A mutatóujj hegye a (0, 0). */
export function createHand(): Graphics {
  const g = new Graphics();
  g.roundRect(-11, 0, 22, 60, 11).fill(0xffffff).stroke({ width: 3, color: INK });
  g.roundRect(-30, 40, 64, 56, 22).fill(0xffffff).stroke({ width: 3, color: INK });
  return g;
}

export function createZzz(): Container {
  const c = new Container();
  [0, 1, 2].forEach((i) => {
    const t = new Text({
      text: 'z',
      style: { fontSize: 22 + i * 8, fill: 0x6c7fa6, fontWeight: '700' },
    });
    t.position.set(i * 16, -i * 22);
    c.addChild(t);
  });
  return c;
}

export function createSparkle(): Graphics {
  const g = new Graphics();
  const pts: number[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 6 : 16;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    pts.push(Math.cos(a) * r, Math.sin(a) * r);
  }
  return g.poly(pts).fill(0xf6d77a);
}

/** Világ-elemek: elemtípus + változat → kis figura (kb. 80 px magas, talppont alul). */
export function createWorldItem(kind: string, variant: string): Container {
  const c = new Container();
  const g = new Graphics();
  c.addChild(g);
  switch (kind) {
    case 'flower': {
      const color =
        { tulip: 0xe8768f, daisy: 0xffffff, poppy: 0xe2574c, bell: 0x9c8fe0, sunflower: 0xf6c94a }[
          variant
        ] ?? 0xf2b8c6;
      g.rect(-3, -50, 6, 50).fill(0x4f7a3f).stroke(ITEM_OUTLINE);
      g.ellipse(-12, -22, 10, 5).fill(0x5f8f4b).stroke(ITEM_OUTLINE);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        g.circle(Math.cos(a) * 13, -62 + Math.sin(a) * 13, 10)
          .fill(color)
          .stroke(ITEM_OUTLINE);
      }
      g.circle(0, -62, 8)
        .fill(variant === 'daisy' ? 0xf6d77a : 0x8a5a2b)
        .stroke(ITEM_OUTLINE);
      break;
    }
    case 'animal': {
      const fig = createAnimal(
        variant === 'bear' ? 'bear' : variant === 'hedgehog' ? 'hedgehog' : 'bunny',
      );
      fig.root.scale.set(0.42);
      if (variant === 'duck' || variant === 'squirrel') {
        const color = variant === 'duck' ? 0xf6d77a : 0xc9733d;
        g.ellipse(0, -28, 30, 26).fill(color).stroke(ITEM_OUTLINE);
        g.circle(18, -60, 18).fill(color).stroke(ITEM_OUTLINE);
        g.circle(24, -64, 3).fill(INK);
        if (variant === 'duck')
          g.poly([34, -60, 50, -56, 34, -52]).fill(0xf29a4a).stroke(ITEM_OUTLINE);
        else g.ellipse(-30, -55, 14, 30).fill(color).stroke(ITEM_OUTLINE);
      } else c.addChild(fig.root);
      break;
    }
    case 'tree': {
      const fruit = { apple: 0xe2574c, pear: 0xc9d65a, cherry: 0xb0283c }[variant] ?? 0xe2574c;
      g.rect(-7, -50, 14, 50).fill(0x8c5a3c).stroke(ITEM_OUTLINE);
      g.circle(0, -80, 40).fill(0x5f8f4b).stroke(ITEM_OUTLINE);
      [-18, 14, 0].forEach((x, i) =>
        g
          .circle(x, -80 + (i - 1) * 14, 7)
          .fill(fruit)
          .stroke(ITEM_OUTLINE),
      );
      break;
    }
    case 'path':
      for (let i = 0; i < 4; i++)
        g.ellipse(-36 + i * 24, -8, 11, 7)
          .fill(variant === 'planks' ? 0xb98259 : 0xc9c2b8)
          .stroke(ITEM_OUTLINE);
      break;
    case 'house':
      g.rect(-34, -50, 68, 50)
        .fill(variant === 'treehouse' ? 0xb98259 : 0xf3e3c3)
        .stroke(ITEM_OUTLINE);
      g.poly([-42, -50, 0, -86, 42, -50]).fill(0xc0574c).stroke(ITEM_OUTLINE);
      g.roundRect(-10, -30, 20, 30, 6).fill(0x8c5a3c);
      break;
    case 'bridge':
      g.moveTo(-45, 0).quadraticCurveTo(0, -40, 45, 0).stroke({ width: 16, color: INK });
      g.moveTo(-45, 0).quadraticCurveTo(0, -40, 45, 0).stroke({ width: 10, color: 0xb98259 });
      break;
  }
  return c;
}

export interface LadybugFigure {
  readonly root: Container;
  /** Lábak mozgatása (sétál-e). */
  walk(now: number, moving: boolean): void;
}

/**
 * Katica felülnézetből, a feje +x irányba néz (a forgatás a haladási irány). Kb. 84 px hosszú:
 * a 4 évesnek is kényelmes célpont.
 */
export function createLadybug(): LadybugFigure {
  const root = new Container();
  const legs = new Graphics();
  const body = new Graphics();
  root.addChild(legs, body);
  body.ellipse(0, 0, 36, 30).fill(0xe2574c).stroke({ width: 3, color: INK });
  body.moveTo(-34, 0).lineTo(30, 0).stroke({ width: 3, color: INK });
  for (const [x, y, r] of [
    [-14, -14, 7],
    [-14, 14, 7],
    [8, -17, 6],
    [8, 17, 6],
    [-26, 0, 5],
  ] as const)
    body.circle(x, y, r).fill(INK);
  body.circle(36, 0, 15).fill(INK);
  body.circle(42, -6, 4).fill(0xffffff).circle(42, 6, 4).fill(0xffffff);
  body.circle(43, -6, 2).fill(INK).circle(43, 6, 2).fill(INK);
  const drawLegs = (phase: number) => {
    legs.clear();
    for (const x of [-16, 2, 20]) {
      const k = Math.sin(phase + x) * 5;
      legs
        .moveTo(x, -24)
        .lineTo(x + k, -40)
        .stroke({ width: 4, color: INK, cap: 'round' });
      legs
        .moveTo(x, 24)
        .lineTo(x - k, 40)
        .stroke({ width: 4, color: INK, cap: 'round' });
    }
  };
  drawLegs(0);
  return {
    root,
    walk: (now, moving) => drawLegs(moving ? now / 60 : 0),
  };
}

/** A katica háza (az útvonal vége): kis piros tetős ház, a talppontja a (0, 0). */
export function createLadybugHome(): Container {
  const c = new Container();
  const g = new Graphics();
  c.addChild(g);
  g.roundRect(-46, -62, 92, 62, 8).fill(0xf3e3c3).stroke({ width: 3, color: INK });
  g.poly([-58, -60, 0, -108, 58, -60]).fill(0xc0574c).stroke({ width: 3, color: INK });
  g.roundRect(-16, -42, 32, 42, 14).fill(0x8c5a3c);
  g.circle(30, -86, 6).fill(0xffffff);
  return c;
}

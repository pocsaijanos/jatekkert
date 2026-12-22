import { Container, Graphics, GraphicsContext, GraphicsPath } from 'pixi.js';
import { Figure, Layer, SHADOWS } from '../../art/figure';
import { ANIMALS, AnimalKind, BUTTERFLY_BODY, BUTTERFLY_WING } from '../../art/figures';

/** Papírréteg → Pixi. Az árnyék ugyanazt a geometriát rajzolja feketére színezve, ezért olcsó. */
function layer(l: Layer): Container {
  const context = new GraphicsContext().path(new GraphicsPath(l.d));
  if (l.fill !== undefined) context.fill(l.fill);
  if (l.stroke) context.stroke({ ...l.stroke, cap: 'round', join: 'round' });
  const top = new Graphics(context);
  // A Graphics csak a saját contextjét szabadítja fel, az átadottat a felső réteg viszi magával.
  top.on('destroyed', () => context.destroy());
  if (!l.cast) return top;
  const group = new Container();
  for (const s of SHADOWS) {
    const g = new Graphics(context);
    g.tint = 0x000000;
    g.alpha = s.alpha;
    g.position.set(s.dx, s.dy);
    group.addChild(g);
  }
  group.addChild(top);
  return group;
}

export function paper(figure: Figure): Container {
  const c = new Container();
  c.addChild(...figure.map(layer));
  return c;
}

export interface Animal {
  readonly kind: AnimalKind;
  readonly root: Container;
  /** Az animált rész (ugrás, nyújtózás), a talpponthoz kötve. */
  readonly body: Container;
  setAwake(awake: boolean): void;
  contains(x: number, y: number): boolean;
  /** Alaphelyzet: elrejtve, nyugalmi testtartásban. */
  reset(): void;
}

export function createAnimal(kind: AnimalKind): Animal {
  const art = ANIMALS[kind];
  const root = new Container();
  const body = new Container();
  const awake = paper(art.awake);
  const asleep = paper(art.asleep);
  body.addChild(paper(art.body), awake, asleep);
  root.addChild(body);
  const animal: Animal = {
    kind,
    root,
    body,
    setAwake: (on) => {
      awake.visible = on;
      asleep.visible = !on;
    },
    contains: (x, y) => {
      const p = { x: (x - root.x) / root.scale.x, y: (y - root.y) / root.scale.y };
      return Math.hypot(p.x - art.hit.x, p.y - art.hit.y) < art.hit.r;
    },
    reset: () => {
      root.visible = false;
      root.alpha = 1;
      body.position.set(0, 0);
      body.scale.set(1);
      body.rotation = 0;
      animal.setAwake(true);
    },
  };
  animal.reset();
  return animal;
}

export interface Butterfly {
  readonly root: Container;
  flap(now: number): void;
}

export function createButterfly(): Butterfly {
  const root = new Container();
  const right = paper(BUTTERFLY_WING);
  const left = paper(BUTTERFLY_WING);
  root.addChild(left, right, paper(BUTTERFLY_BODY));
  const flap = (now: number) => {
    const k = 0.6 + 0.4 * Math.abs(Math.sin(now / 110));
    right.scale.x = k;
    left.scale.x = -k;
  };
  flap(0);
  return { root, flap };
}

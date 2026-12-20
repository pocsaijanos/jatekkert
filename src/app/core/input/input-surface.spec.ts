import { InputSurface, ZonePointerEvent } from './input-surface';

function pointer(type: string, id: number, x: number, y: number): Event {
  const e = new MouseEvent(type, { clientX: x, clientY: y, bubbles: true });
  Object.defineProperty(e, 'pointerId', { value: id });
  return e;
}

describe('InputSurface', () => {
  let el: HTMLDivElement;
  let surface: InputSurface;

  beforeEach(() => {
    el = document.createElement('div');
    document.body.appendChild(el);
    el.getBoundingClientRect = () => ({ left: 20, top: 10, width: 1000, height: 700 }) as DOMRect;
    surface = new InputSurface(el);
    surface.setLayout('split', 1000, 700);
  });

  afterEach(() => {
    surface.destroy();
    el.remove();
  });

  it('a felülethez relatív koordinátával a megfelelő zónának küld', () => {
    const left: ZonePointerEvent[] = [];
    const right: ZonePointerEvent[] = [];
    surface.zone('left').on('down', (e) => left.push(e));
    surface.zone('right').on('down', (e) => right.push(e));

    el.dispatchEvent(pointer('pointerdown', 1, 120, 60));
    el.dispatchEvent(pointer('pointerdown', 2, 920, 60));

    expect(left.map((e) => [e.pointerId, e.x, e.y])).toEqual([[1, 100, 50]]);
    expect(right.map((e) => [e.pointerId, e.x, e.y])).toEqual([[2, 900, 50]]);
  });

  it('move és up a kezdő zónához megy, akkor is, ha az ujj átcsúszott', () => {
    const got: string[] = [];
    surface.zone('left').on('move', () => got.push('left.move'));
    surface.zone('left').on('up', () => got.push('left.up'));
    surface.zone('right').on('move', () => got.push('right.move'));

    el.dispatchEvent(pointer('pointerdown', 1, 120, 60));
    el.dispatchEvent(pointer('pointermove', 1, 900, 60));
    el.dispatchEvent(pointer('pointerup', 1, 900, 60));

    expect(got).toEqual(['left.move', 'left.up']);
  });

  it('a zóna bounds-a követi a layoutot', () => {
    expect(surface.zone('right').bounds).toEqual({ x: 500, y: 0, width: 500, height: 700 });
    surface.setLayout('split', 1200, 800);
    expect(surface.zone('right').bounds).toEqual({ x: 600, y: 0, width: 600, height: 800 });
  });

  it('destroy() után nem küld eseményt', () => {
    const spy = vi.fn();
    surface.zone('left').on('down', spy);
    surface.destroy();
    el.dispatchEvent(pointer('pointerdown', 1, 120, 60));
    expect(spy).not.toHaveBeenCalled();
  });
});

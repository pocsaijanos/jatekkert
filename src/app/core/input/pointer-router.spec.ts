import { PointerRouter, layoutZones } from './pointer-router';

describe('layoutZones', () => {
  it('full: egy zóna a teljes felületen', () => {
    expect(layoutZones('full', 1000, 700)).toEqual([
      { id: 'full', rect: { x: 0, y: 0, width: 1000, height: 700 } },
    ]);
  });

  it('split: bal és jobb fél', () => {
    expect(layoutZones('split', 1000, 700)).toEqual([
      { id: 'left', rect: { x: 0, y: 0, width: 500, height: 700 } },
      { id: 'right', rect: { x: 500, y: 0, width: 500, height: 700 } },
    ]);
  });
});

describe('PointerRouter', () => {
  const split = () => {
    const r = new PointerRouter();
    r.setZones(layoutZones('split', 1000, 700));
    return r;
  };

  it('a pointerdown pozíciója dönti el a zónát', () => {
    const r = split();
    expect(r.down(1, 100, 100)).toBe('left');
    expect(r.down(2, 900, 100)).toBe('right');
  });

  it('a pointerId az elengedésig a kezdő zónához kötődik, akkor is, ha átcsúszik', () => {
    const r = split();
    r.down(1, 100, 100);
    expect(r.route(1)).toBe('left');
    expect(r.up(1)).toBe('left');
    expect(r.route(1)).toBeNull();
  });

  it('zónán kívüli érintést nem köt meg', () => {
    const r = split();
    expect(r.down(1, -5, 100)).toBeNull();
    expect(r.route(1)).toBeNull();
    expect(r.up(1)).toBeNull();
  });

  it('a határ a jobb zónához tartozik (félig nyitott intervallum)', () => {
    expect(split().down(1, 500, 10)).toBe('right');
  });

  it('két ujj két zónában egyszerre, egymástól függetlenül', () => {
    const r = split();
    r.down(1, 10, 10);
    r.down(2, 990, 10);
    expect(r.up(2)).toBe('right');
    expect(r.route(1)).toBe('left');
  });

  it('újra-layout után a folyamatban lévő érintés a régi zónájánál marad', () => {
    const r = split();
    r.down(1, 10, 10);
    r.setZones(layoutZones('full', 1000, 700));
    expect(r.route(1)).toBe('left');
    expect(r.down(2, 10, 10)).toBe('full');
  });

  it('reset() minden kötést elenged', () => {
    const r = split();
    r.down(1, 10, 10);
    r.reset();
    expect(r.route(1)).toBeNull();
  });
});

import { FrameScheduler, MAX_FRAME_MS } from './frame-scheduler';

describe('FrameScheduler', () => {
  it('az első képkocka dt = 0, utána a különbség', () => {
    const s = new FrameScheduler();
    const dts: number[] = [];
    s.add((_, dt) => dts.push(dt));
    s.tick(1000);
    s.tick(1016);
    expect(dts).toEqual([0, 16]);
  });

  it('a dt felülről korlátos', () => {
    const s = new FrameScheduler();
    const dts: number[] = [];
    s.add((_, dt) => dts.push(dt));
    s.tick(0);
    s.tick(5000);
    expect(dts[1]).toBe(MAX_FRAME_MS);
  });

  it('szünetben nem hív, folytatás után dt = 0', () => {
    const s = new FrameScheduler();
    const dts: number[] = [];
    s.add((_, dt) => dts.push(dt));
    s.tick(0);
    s.pause();
    s.tick(16);
    s.resume();
    s.tick(3000);
    s.tick(3016);
    expect(dts).toEqual([0, 0, 16]);
  });

  it('leiratkozás után nem hív', () => {
    const s = new FrameScheduler();
    const spy = vi.fn();
    const off = s.add(spy);
    off();
    s.tick(0);
    expect(spy).not.toHaveBeenCalled();
  });
});

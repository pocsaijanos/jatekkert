import { Tweener } from './tweener';

describe('Tweener', () => {
  it('0-ból 1-be halad, a végén pontosan 1, és egyszer zár', () => {
    const t = new Tweener();
    const seen: number[] = [];
    const done = vi.fn();
    t.run(100, (p) => seen.push(p), done);
    t.update(50);
    t.update(80);
    t.update(50);
    expect(seen).toEqual([0.5, 1]);
    expect(done).toHaveBeenCalledOnce();
  });

  it('szünetben (nincs update) nem halad', () => {
    const t = new Tweener();
    const fn = vi.fn();
    t.after(100, fn);
    t.update(99);
    expect(fn).not.toHaveBeenCalled();
    t.update(1);
    expect(fn).toHaveBeenCalledOnce();
  });

  it('befejezés közben indított animáció nem vész el', () => {
    const t = new Tweener();
    const second = vi.fn();
    t.after(10, () => t.after(10, second));
    t.update(10);
    t.update(10);
    expect(second).toHaveBeenCalledOnce();
  });

  it('clear() közben futó befejezés után sem tér vissza a régi lista eleme', () => {
    const t = new Tweener();
    const fn = vi.fn();
    t.after(10, fn);
    t.clear();
    t.update(20);
    expect(fn).not.toHaveBeenCalled();
  });
});

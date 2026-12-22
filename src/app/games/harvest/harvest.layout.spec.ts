import { basketAt, basketXs } from './harvest.layout';

const right = { x: 590, y: 0, width: 590, height: 820 };

describe('kosarak elrendezése', () => {
  it.each([2, 3])('%i kosárnál a kosár közepén elengedve az a kosár jár', (n) => {
    basketXs(right, n).forEach((x, i) => expect(basketAt(right, n, 700, x, 500)).toBe(i));
  });

  it('a kosár fölött és a zónán kívül elengedve is a legközelebbi számít', () => {
    expect(basketAt(right, 3, 700, 600, 20)).toBe(0);
    expect(basketAt(right, 3, 700, 400, 500)).toBe(0);
    expect(basketAt(right, 3, 700, 1300, 500)).toBe(2);
  });

  it('ha alig mozdította meg, nem számít kosárba tételnek', () => {
    expect(basketAt(right, 2, 700, 700, 680)).toBeNull();
  });
});

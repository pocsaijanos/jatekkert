import { ZONE_CAPACITY, VARIANTS, PendingReward, WorldState } from './world.types';
import {
  WorldError,
  addPending,
  initialWorld,
  isZoneFull,
  moveItem,
  nextVariant,
  placePending,
} from './world.logic';

const reward = (id: string, kind: PendingReward['kind'] = 'flower'): PendingReward => ({
  id,
  kind,
  variant: 'tulip',
  earnedBy: ['p1'],
  earnedFrom: { gameId: 'statue', sessionId: 1 },
});

const NOW = '2026-12-20T10:00:00.000Z';

describe('initialWorld', () => {
  it('csak a rét nyitott, üres', () => {
    expect(initialWorld()).toEqual({
      schemaVersion: 1,
      unlockedZones: ['meadow'],
      items: [],
      pendingRewards: [],
    });
  });
});

describe('nextVariant', () => {
  it('determinisztikusan körbejár a változatokon (nem véletlen)', () => {
    let w: WorldState = initialWorld();
    const seen: string[] = [];
    for (let i = 0; i < VARIANTS.flower.length + 1; i++) {
      const v = nextVariant(w, 'flower');
      seen.push(v);
      w = addPending(w, { ...reward(`r${i}`), variant: v });
    }
    expect(seen).toEqual([...VARIANTS.flower, VARIANTS.flower[0]]);
  });
});

describe('addPending', () => {
  it('hozzáadja a lerakatlan jutalmat, és nem módosítja a bemenetet', () => {
    const w0 = initialWorld();
    const w1 = addPending(w0, reward('a'));
    expect(w1.pendingRewards.map((r) => r.id)).toEqual(['a']);
    expect(w0.pendingRewards).toEqual([]);
  });

  it('ugyanazt a jutalmat kétszer nem veszi fel (idempotens)', () => {
    const w = addPending(addPending(initialWorld(), reward('a')), reward('a'));
    expect(w.pendingRewards).toHaveLength(1);
  });
});

describe('placePending', () => {
  it('a lerakott elem átkerül az itemek közé, a koordináta a 0..1 tartományba szorul', () => {
    const w = addPending(initialWorld(), reward('a'));
    const { state } = placePending(w, 'a', 'meadow', 1.4, -0.2, NOW);
    expect(state.pendingRewards).toEqual([]);
    expect(state.items).toEqual([{ ...reward('a'), zone: 'meadow', x: 1, y: 0, placedAt: NOW }]);
  });

  it('ismeretlen jutalomra hibát dob', () => {
    expect(() => placePending(initialWorld(), 'x', 'meadow', 0.5, 0.5, NOW)).toThrow(WorldError);
  });

  it('zárt zónába nem lehet lerakni', () => {
    const w = addPending(initialWorld(), reward('a'));
    expect(() => placePending(w, 'a', 'pond', 0.5, 0.5, NOW)).toThrow(WorldError);
  });

  it('ha a zóna megtelik, nyílik a következő, és ezt jelzi', () => {
    let w: WorldState = initialWorld();
    const cap = ZONE_CAPACITY.meadow;
    let unlocked: string | null = null;
    for (let i = 0; i < cap; i++) {
      w = addPending(w, reward(`r${i}`));
      ({ state: w, unlocked } = placePending(w, `r${i}`, 'meadow', 0.5, 0.5, NOW));
      if (i < cap - 1) expect(unlocked).toBeNull();
    }
    expect(unlocked).toBe('pond');
    expect(w.unlockedZones).toEqual(['meadow', 'pond']);
    expect(isZoneFull(w, 'meadow')).toBe(true);
  });

  it('teli zónába nem lehet több elemet tenni', () => {
    let w: WorldState = initialWorld();
    for (let i = 0; i <= ZONE_CAPACITY.meadow; i++) w = addPending(w, reward(`r${i}`));
    for (let i = 0; i < ZONE_CAPACITY.meadow; i++)
      w = placePending(w, `r${i}`, 'meadow', 0.5, 0.5, NOW).state;
    expect(() => placePending(w, `r${ZONE_CAPACITY.meadow}`, 'meadow', 0.5, 0.5, NOW)).toThrow(
      WorldError,
    );
  });

  it('az utolsó zóna megtelte után nem nyit újat', () => {
    const w: WorldState = { ...initialWorld(), unlockedZones: ['meadow', 'pond', 'hill'] };
    let s: WorldState = w;
    let unlocked: string | null = null;
    for (let i = 0; i < ZONE_CAPACITY.hill; i++) {
      s = addPending(s, reward(`h${i}`));
      ({ state: s, unlocked } = placePending(s, `h${i}`, 'hill', 0.5, 0.5, NOW));
    }
    expect(unlocked).toBeNull();
    expect(s.unlockedZones).toEqual(['meadow', 'pond', 'hill']);
  });
});

describe('moveItem', () => {
  it('a lerakott elem szabadon áthelyezhető ugyanazon a zónán belül', () => {
    let w = addPending(initialWorld(), reward('a'));
    w = placePending(w, 'a', 'meadow', 0.1, 0.1, NOW).state;
    w = moveItem(w, 'a', 0.7, 0.3);
    expect(w.items[0]).toMatchObject({ x: 0.7, y: 0.3, zone: 'meadow' });
  });

  it('ismeretlen elemre hibát dob', () => {
    expect(() => moveItem(initialWorld(), 'nincs', 0.5, 0.5)).toThrow(WorldError);
  });
});

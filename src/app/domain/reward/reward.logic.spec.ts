import { SessionResult } from '../model';
import { addPending, initialWorld } from '../world/world.logic';
import { evaluateReward } from './reward.logic';
import { REWARD_RULES } from './reward.rules';

const result = (over: Partial<SessionResult> = {}): SessionResult => ({
  gameId: 'statue',
  playerId: 'boy',
  startedAt: '2026-12-20T10:00:00.000Z',
  durationMs: 100_000,
  level: 2,
  completed: true,
  levelUp: false,
  ...over,
});

const idGen = () => 'reward-1';

describe('evaluateReward', () => {
  it('befejezett Szobor-kör → egy virág, a soron következő változattal', () => {
    const r = evaluateReward(REWARD_RULES, [result()], 7, initialWorld(), idGen);
    expect(r).toEqual({
      id: 'reward-1',
      kind: 'flower',
      variant: 'tulip',
      earnedBy: ['boy'],
      earnedFrom: { gameId: 'statue', sessionId: 7 },
    });
  });

  it('a változat a világ állapotától függ, nem véletlen', () => {
    const world = addPending(initialWorld(), {
      id: 'x',
      kind: 'flower',
      variant: 'tulip',
      earnedBy: ['boy'],
      earnedFrom: { gameId: 'statue', sessionId: 1 },
    });
    expect(evaluateReward(REWARD_RULES, [result()], 2, world, idGen)?.variant).toBe('daisy');
  });

  it('félbehagyott kör nem ad jutalmat', () => {
    expect(
      evaluateReward(REWARD_RULES, [result({ completed: false })], 1, initialWorld(), idGen),
    ).toBeNull();
  });

  it('a teljesítmény nem számít: 1. szinten, szintlépés nélkül is jár az elem', () => {
    expect(
      evaluateReward(REWARD_RULES, [result({ level: 1 })], 1, initialWorld(), idGen),
    ).not.toBeNull();
  });

  it('közös játék: egy közös elem, mindkét játékos nevén', () => {
    const r = evaluateReward(
      REWARD_RULES,
      [
        result({ gameId: 'peek-feed', playerId: 'girl' }),
        result({ gameId: 'peek-feed', playerId: 'boy' }),
      ],
      3,
      initialWorld(),
      idGen,
    );
    expect(r?.kind).toBe('animal');
    expect(r?.earnedBy).toEqual(['girl', 'boy']);
  });

  it('közös játéknál elég, ha az egyik eredmény teljesíti a szabályt (közös siker)', () => {
    const r = evaluateReward(
      REWARD_RULES,
      [
        result({ gameId: 'peek-feed', playerId: 'girl' }),
        result({ gameId: 'peek-feed', playerId: 'boy', completed: false }),
      ],
      3,
      initialWorld(),
      idGen,
    );
    expect(r?.earnedBy).toEqual(['girl', 'boy']);
  });

  it('szabály nélküli játék (játszótér) nem ad jutalmat', () => {
    expect(
      evaluateReward(REWARD_RULES, [result({ gameId: 'playground' })], 1, initialWorld(), idGen),
    ).toBeNull();
  });

  it('eltérő játékok eredményeit nem lehet egy körként értékelni', () => {
    expect(() =>
      evaluateReward(
        REWARD_RULES,
        [result(), result({ gameId: 'peek-feed' })],
        1,
        initialWorld(),
        idGen,
      ),
    ).toThrow();
  });

  it('üres eredménylista: nincs jutalom', () => {
    expect(evaluateReward(REWARD_RULES, [], 1, initialWorld(), idGen)).toBeNull();
  });
});

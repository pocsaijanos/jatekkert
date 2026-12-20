import { StatueTrial } from './statue.types';
import { statueMetrics } from './statue.metrics';

let i = 0;
const t = (
  stimulus: StatueTrial['stimulus'],
  response: StatueTrial['response'],
  rtMs?: number,
  ruleSet: 'A' | 'B' = 'A',
): StatueTrial => ({
  index: i++,
  stimulus,
  ruleSet,
  shownAt: 0,
  response,
  rtMs,
});

describe('statueMetrics', () => {
  it('accuracy = (go-találat + visszatartott no-go) / összes próba', () => {
    const m = statueMetrics([
      t('go', 'tap', 500),
      t('go', 'none'),
      t('nogo', 'none'),
      t('nogo', 'tap', 400),
    ]);
    expect(m.accuracy).toBe(0.5);
    expect(m.goHitRate).toBe(0.5);
    expect(m.falseAlarmRate).toBe(0.5);
  });

  it('az anticipáció nem találat go-nál, és téves riasztás no-go-nál', () => {
    const m = statueMetrics([t('go', 'anticipation'), t('nogo', 'anticipation')]);
    expect(m.goHitRate).toBe(0);
    expect(m.falseAlarmRate).toBe(1);
    expect(m.accuracy).toBe(0);
  });

  it('a pillangó (distractor) visszatartása helyes válasz, a koppintás külön rátába megy', () => {
    const m = statueMetrics([
      t('go', 'tap', 300),
      t('distractor', 'none'),
      t('distractor', 'tap', 200),
    ]);
    expect(m.accuracy).toBeCloseTo(2 / 3);
    expect(m.distractorTapRate).toBe(0.5);
    expect(m.falseAlarmRate).toBe(0);
  });

  it('distractor nélkül nincs distractorTapRate', () => {
    expect(statueMetrics([t('go', 'tap', 300)]).distractorTapRate).toBeUndefined();
  });

  it('a medián reakcióidő csak a go-találatokból számol', () => {
    const m = statueMetrics([
      t('go', 'tap', 300),
      t('go', 'tap', 500),
      t('go', 'tap', 900),
      t('nogo', 'tap', 100),
    ]);
    expect(m.medianRtMs).toBe(500);
  });

  it('páros elemszámnál a két középső átlaga', () => {
    expect(statueMetrics([t('go', 'tap', 300), t('go', 'tap', 500)]).medianRtMs).toBe(400);
  });

  it('szabálycsere után külön pontosság (B szabály)', () => {
    const m = statueMetrics([
      t('go', 'tap', 300),
      t('go', 'tap', 300, 'B'),
      t('nogo', 'tap', 300, 'B'),
    ]);
    expect(m.postSwitchAccuracy).toBe(0.5);
  });

  it('üres kör: nullák, nem NaN', () => {
    const m = statueMetrics([]);
    expect(m).toEqual({ accuracy: 0, goHitRate: 0, falseAlarmRate: 0, medianRtMs: 0 });
  });
});

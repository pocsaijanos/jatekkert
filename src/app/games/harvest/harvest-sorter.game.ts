import { HARVEST_SWITCH_MS, HarvestCoop, sortMetrics } from '../../domain/harvest/harvest.coop';
import { HarvestSorterResult } from '../../domain/harvest/harvest.types';
import { RoundTiming } from '../../domain/model';
import { BaseGame } from '../shared/base-game';
import { HarvestSorterScene } from './harvest-sorter.scene';

/**
 * Almaszüret, jobb oldal (4 éves): a begurult gyümölcsöt a kosár címkéje szerint válogatja. Ez a
 * modul hajtja a közös sávot (`coop.tick`), hogy képkockánként pontosan egyszer lépjen.
 */
export class HarvestSorterGame extends BaseGame<HarvestSorterResult> {
  readonly id = 'harvest-sort';
  private scene!: HarvestSorterScene;
  /** Az az ujj, amelyik a gyümölcsöt fogja; a többi érintés közben nem számít. */
  private holder: number | null = null;

  constructor(private readonly coop: HarvestCoop) {
    super();
  }

  protected onStart(): void {
    const { ctx, coop } = this;
    const { baskets, rules } = coop.level;
    const scene = (this.scene = new HarvestSorterScene(() => ctx.bounds, baskets, rules[0]));
    ctx.stage.addChild(scene.root);
    scene.relayout();

    this.listen(
      coop.events.on('revealed', (fruit) => scene.expect(fruit)),
      coop.events.on('arrived', () => scene.arrived()),
      coop.sorting.on('sorted', (fruit) => {
        scene.collect(fruit.basket);
        ctx.sound.play('arrive');
      }),
      coop.sorting.on('returned', () => scene.sendHome()),
      coop.sorting.on('help', (fruit) => scene.showHelp(fruit.basket)),
      coop.sorting.on('ruleSwitch', (rule) => {
        scene.switchRule(rule, HARVEST_SWITCH_MS);
        ctx.sound.play('ruleSwitch');
      }),
      coop.events.on('outro', () => {
        scene.outro();
        ctx.sound.play('reward');
      }),
      coop.events.on('done', () => ctx.finish()),
      ctx.input.on('down', (e) => {
        if (this.holder !== null || !scene.grab(e.x, e.y)) return;
        this.holder = e.pointerId;
        coop.activity();
        ctx.sound.play('tap');
      }),
      ctx.input.on('move', (e) => {
        if (e.pointerId !== this.holder) return;
        scene.drag(e.x, e.y);
        coop.activity();
      }),
      ctx.input.on('up', (e) => {
        if (e.pointerId !== this.holder) return;
        this.holder = null;
        const basket = scene.dropTarget();
        if (basket === null) scene.sendHome();
        else coop.place(basket);
      }),
      ctx.input.on('cancel', (e) => e.pointerId === this.holder && this.release()),
      ctx.onFrame((_now, dt) => {
        coop.tick(dt);
        scene.update(dt);
        scene.roll(coop.laneProgress);
      }),
    );
  }

  override pause(): void {
    this.release();
  }

  protected result(timing: RoundTiming): HarvestSorterResult {
    const { coop } = this;
    return {
      gameId: 'harvest-sort',
      ...timing,
      level: coop.level.level,
      completed: coop.isDone,
      levelUp: false,
      trials: coop.trials,
      ...sortMetrics(coop.trials),
    };
  }

  private release(): void {
    if (this.holder === null) return;
    this.holder = null;
    this.scene.sendHome();
  }
}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { GameHost, HostedGame } from '../core/game/game-host';
import { TapGardenGame } from '../games/playground/tap-garden.game';

/** Fejlesztői játszótér: két zóna, mindkét oldalon koppintásra virág nő. A platformréteg iPad-tesztjéhez. */
@Component({
  selector: 'app-playground-page',
  imports: [GameHost],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-game-host [games]="games" />`,
  styles: `
    :host {
      display: block;
      height: 100dvh;
    }
  `,
})
export class PlaygroundPage {
  protected readonly games: readonly HostedGame[] = [
    {
      module: new TapGardenGame({ background: 0xf7e6ea, petals: [0xf2b8c6, 0xe89ab0, 0xf6c9a0] }),
      level: undefined,
      player: {
        id: 'demo-left',
        avatar: 'bunny',
        color: '#f2b8c6',
        ageBand: 'toddler',
        createdAt: '',
      },
    },
    {
      module: new TapGardenGame({ background: 0xe3eef7, petals: [0x9cc3e6, 0xb7a6e0, 0x8fd1c1] }),
      level: undefined,
      player: {
        id: 'demo-right',
        avatar: 'bear',
        color: '#9cc3e6',
        ageBand: 'preschool',
        createdAt: '',
      },
    },
  ];
}

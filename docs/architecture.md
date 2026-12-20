# Játékkert – architektúra

## Áttekintés
Statikus PWA backend nélkül. A repó `pocsaijanos/jatekkert`, így a Pages címe `https://pocsaijanos.github.io/jatekkert/`, a `base-href` értéke `/jatekkert/`. Minden adat az eszközön marad (IndexedDB). A GitHub Pages szolgálja ki, a GitHub Actions deployol.

```
┌───────────────────────────── Angular shell ─────────────────────────────┐
│  Routing · Profilválasztó · Szülői felület (kapu mögött) · Időkeret     │
│  GameHostComponent (<canvas>, Pixi Application, runOutsideAngular)       │
└───────────────┬─────────────────────────────────────────────────────────┘
                │ GameContext (eventBus, sound, clock, input, rng)   
┌───────────────▼──────────────┐   ┌──────────────────────────────────────┐
│ Játékmodulok (GameModule)    │   │ CoopSession (két szerep, közös sáv)  │
│ Statue · PeekFeed · Path ... │◄──┤ revealer ⇄ lane ⇄ responder          │
└───────────────┬──────────────┘   └──────────────────────────────────────┘
                │ SessionResult (játékosonként)
┌───────────────▼─────────────────────────────────────────────────────────┐
│ Domain szolgáltatások: DifficultyService · RewardService · WorldService │
│ ProfileService · ScreenTimeService · BackupService                      │
└───────────────┬─────────────────────────────────────────────────────────┘
┌───────────────▼─────────────────────────────────────────────────────────┐
│ Repository-k (interfész): SessionRepository · WorldRepository ·         │
│ ProfileRepository  →  v1: Dexie/IndexedDB                               │
└─────────────────────────────────────────────────────────────────────────┘
```

## Fő interfészek
```ts
type GameId = 'statue' | 'peek-feed' | 'path' | 'harvest' | 'gate';
type Skill = 'inhibition' | 'working-memory' | 'flexibility' | 'fine-motor' | 'cause-effect';
type AgeBand = 'toddler' | 'preschool';

interface GameContext {
  readonly stage: import('pixi.js').Container;
  readonly bounds: { x: number; y: number; width: number; height: number }; // InputZone területe
  readonly events: EventBus;
  readonly sound: SoundService;
  readonly clock: Clock;           // performance.now() wrapper, tesztben mockolható
  readonly input: InputZone;
  readonly rng: Rng;               // seedelhető, tesztelhető
  readonly player: PlayerProfile;
}

interface GameModule<TLevel = unknown, TResult extends SessionResult = SessionResult> {
  readonly id: GameId;
  readonly skills: readonly Skill[];
  start(ctx: GameContext, level: TLevel): void;
  pause(): void;
  resume(): void;
  stop(): TResult;
}

interface SessionResult {
  gameId: GameId;
  playerId: string;
  startedAt: string;     // ISO
  durationMs: number;
  level: number;
  completed: boolean;
  levelUp: boolean;
}

interface DifficultyStrategy<TResult extends SessionResult> {
  next(current: number, history: readonly TResult[]): number;
}

interface GestureProgression {           // 2 évesnek: szint helyett mozdulattípus
  next(history: readonly GestureAttempt[]): 'tap' | 'swipe' | 'drag';
}
```

### Szobor-specifikus típusok
```ts
interface StatueLevel {
  level: number;
  goRatio: number;          // 0.8
  visibleMs: number;        // 2500
  isiMs: number;            // 1500
  isiJitterMs: number;      // 200
  distractorRatio: number;  // 0 | 0.1
  maxConsecutiveNoGo: number;
  ruleSwitch: boolean;
}

interface StatueTrial {
  index: number;
  stimulus: 'go' | 'nogo' | 'distractor';
  ruleSet: 'A' | 'B';
  shownAt: number;
  response: 'tap' | 'none' | 'anticipation';
  rtMs?: number;
}

interface StatueResult extends SessionResult {
  trials: StatueTrial[];
  goHitRate: number;
  falseAlarmRate: number;
  distractorTapRate?: number;
  medianRtMs: number;
  postSwitchAccuracy?: number;
}
```

### Állapotgép (Szobor)
```
Intro → Practice → Trials ⇄ Paused → [RuleSwitch → SwitchPractice → Trials] → Outro → Done
Trials: ISI → Emerging(200ms) → Visible → Hiding(200ms) → next | Outro
```
- A próbasorozat generálása tiszta függvény: `(level, rng) → Stimulus[]`. Unit-tesztelhető az arányokra, a no-go korlátra és az első 3 go-ra.
- Az állapotgép a `Clock`-ot és az `Rng`-t a `GameContext`-ből kapja, így determinisztikusan tesztelhető.

## Kooperatív játék
```ts
interface CoopSession {
  readonly left: { player: PlayerProfile; role: 'revealer' };
  readonly right: { player: PlayerProfile; role: 'responder' };
  start(): void;
  stop(): [SessionResult, SessionResult];   // játékosonként
}

// Kukucs-Etetés esemény-csővezeték
revealer.on('revealed', animal => lane.send(animal));
lane.on('arrived', animal => responder.present(animal));
responder.on('resolved', r => events.emit('coop.resolved', r));
```
- Két `InputZone` van a képernyő két felén. A `pointerdown` pozíciója dönti el, melyik zónáé az érintés, és a `pointerId` az elengedésig oda kötődik.
- A báty oldala a Szobor logikáját használja újra. A reakcióidő a `lane.arrived` pillanatától számít.

## Jutalmak és világ
```ts
interface RewardRule {
  gameId: GameId;
  when: (r: SessionResult) => boolean;
  grant: { kind: WorldItemKind; variant?: string };
}

type ZoneId = 'meadow' | 'pond' | 'hill';
type WorldItemKind = 'flower' | 'animal' | 'path' | 'house' | 'bridge' | 'tree';

interface WorldItem {
  id: string;
  kind: WorldItemKind;
  variant: string;
  zone: ZoneId;
  x: number; y: number;          // zóna-relatív, 0..1
  earnedBy: string[];            // playerId-k (közös játéknál kettő)
  earnedFrom: { gameId: GameId; sessionId: number };
  placedAt: string;
}

interface WorldState {
  schemaVersion: 1;
  unlockedZones: ZoneId[];
  items: WorldItem[];
  pendingRewards: Omit<WorldItem, 'x' | 'y' | 'placedAt' | 'zone'>[];
}
```
- A `RewardService` a `SessionResult`-ból a szabálytábla alapján ad jutalmat, és a `pendingRewards`-ba teszi.
- A `WorldService` az egyetlen író. Ő végzi a lerakást (szabadon, drag-and-drop) és a zónák feloldását, ha egy zóna megtelik.
- A lerakatlan jutalom megmarad a következő indításig.

## Perzisztencia (Dexie)
```ts
db = new Dexie('jatekkert-v1');
db.version(1).stores({
  profiles: 'id',
  sessions: '++id, playerId, gameId, startedAt',
  world:    'key',          // 'state' → WorldState
  settings: 'key',
});
```
- Minden kulcs és DB-név `jatekkert-` prefixet kap, mert a `<user>.github.io` origin közös.
- A sémát a Dexie `version(n).upgrade()` migrálja. A régi mentést soha nem dobjuk el.
- **Export:** JSON `{ schemaVersion, exportedAt, profiles, sessions, world, settings }`. iPaden `navigator.share({ files })`, fallback `<a download>`.
- **Import:** a séma és a verzió validálása, majd migráció, majd tranzakcionális felülírás.
- Induláskor `navigator.storage.persist()`.

## Hang (SoundService)
Nincs beszéd, narráció vagy hangfájl. Csak szintetizált effekthangok szólnak, a minta az `auto-versenyzo` repó `src/services/AudioService.ts` fájlja.
```ts
type SoundName = 'tap' | 'feed' | 'sleepHum' | 'stretch' | 'peek' | 'arrive' | 'ruleSwitch' | 'reward' | 'place';

interface SoundService {
  unlock(): Promise<void>;          // „Kezdjük!” gombnál: AudioContext létrehozása és resume()
  play(name: SoundName): void;      // fire-and-forget, hiba esetén csendben nem szól
  setEnabled(sound: boolean): void; // szülői beállítás
}
```
- Implementáció: `WebAudioSoundService`. Egyetlen `AudioContext` és master gain. A hang egy `Note[]` (frekvencia, opcionális csúszás `f2`, kezdés, hossz, csúcs, `sine`/`triangle`).
- Puha karakter: 30 ms felfutás, exponenciális lecsengés, 0,12–0,35 csúcshangerő, pentaton hangok, nincs disszonancia.
- **Nincs hibahang.** A no-go-ra koppintásnál a `stretch` egy barátságos, lefelé csúszó hang.
- iOS: minden `pointerup` újraéleszti az `interrupted` állapotú contextet. `navigator.audioSession.type = 'playback'`, ahol elérhető, hogy a némító kapcsoló ne némítsa.
- Az `AudioContext` factory-n át jön, így a szolgáltatás böngésző nélkül unit-tesztelhető.

## PWA és GitHub Pages
- `ng add @angular/pwa`. Az `ngsw-config.json` prefetch-eli az app shellt. Hang- és képfájl nincs, mert a hang szintetizált, a grafika kódban rajzolt.
- Manifest: `start_url` és `scope` = `/<repo>/`, `display: standalone`, `orientation: landscape`.
- Standalone-ellenőrzés: `matchMedia('(display-mode: standalone)')`. Ha hamis, egy telepítési útmutató képernyő jön, játék nélkül.
- Frissítés: `SwUpdate.versionUpdates`, jelzés a szülői felületen, váltás a következő indításkor.

### GitHub Actions (`.github/workflows/deploy.yml`)
```yaml
name: deploy
on: { push: { branches: [main] }, workflow_dispatch: {} }
permissions: { contents: read, pages: write, id-token: write }
concurrency: { group: pages, cancel-in-progress: true }
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: { name: github-pages, url: '${{ steps.d.outputs.page_url }}' }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npm test -- --run
      - run: npx ng build --base-href /${{ github.event.repository.name }}/
      - run: cp dist/jatekkert/browser/index.html dist/jatekkert/browser/404.html
      - uses: actions/upload-pages-artifact@v3
        with: { path: dist/jatekkert/browser }
      - id: d
        uses: actions/deploy-pages@v4
```
A repó **Settings › Pages** oldalán a Source legyen „GitHub Actions”.

## Docker (csak dev)
- `docker-compose.yml`: egy `web` szolgáltatás, `node:22-alpine`, `npm ci && npx ng serve --host 0.0.0.0 --poll 1000`. Bind mount, a `node_modules` named volume-ban (a host és a konténer eltérő platformja miatt).
- Prodban nincs konténer, a Pages szolgál ki.
- iPad-teszt kamerával vagy service workerrel csak HTTPS-en megy: a Pages deployon vagy egy preview-n teszteljünk.

## iOS buktatók
- A hang csak felhasználói gesztus után indulhat.
- `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none` a játékfelületen.
- A dupla koppintásos nagyítást a viewport meta tiltsa (`maximum-scale=1`), és a játékfelületen a Pointer Events kezelje az érintést.
- Háttérbe kerüléskor (`visibilitychange`) a kör szünetel.
- A Safari-tab és a kezdőképernyős app tárolója külön van. A játék csak standalone módban fut.

## Tesztstratégia
- Unit:
  - próbasorozat-generátor;
  - `StatueStateMachine` fake clockkal;
  - `DifficultyStrategy`;
  - `RewardService` szabályai;
  - `WorldService` (lerakás, zóna feloldása);
  - export/import körút.
- A repository-k Dexie-tesztje `fake-indexeddb`-vel.
- A Pixi-rendering manuális teszt iPaden.

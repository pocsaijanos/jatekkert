# Játékkert – architektúra

## Áttekintés
Statikus PWA backend nélkül. A repó `pocsaijanos/jatekkert`, így a Pages címe `https://pocsaijanos.github.io/jatekkert/`, a `base-href` értéke `/jatekkert/`. Minden adat az eszközön marad (IndexedDB). A GitHub Pages szolgálja ki, a GitHub Actions deployol.

```
┌───────────────────────────── Angular shell ─────────────────────────────┐
│  Routing · Profilválasztó · Szülői felület (kapu mögött) · Időkeret     │
│  GameHostComponent (<canvas>, Pixi Application, zoneless)                │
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
type GameId = 'statue' | 'peek-feed' | 'path' | 'harvest' | 'gate' | 'playground'; // playground: fejlesztői játszótér
type Skill = 'inhibition' | 'working-memory' | 'flexibility' | 'fine-motor' | 'cause-effect';
type AgeBand = 'toddler' | 'preschool';

interface GameContext {
  readonly stage: import('pixi.js').Container;
  readonly bounds: Rect;            // az InputZone aktuális területe, átméretezéskor változik (getter)
  readonly events: EventBus<GameEvents>;
  readonly sound: SoundService;
  readonly clock: Clock;           // performance.now() wrapper, tesztben mockolható
  readonly input: InputZone;
  readonly rng: Rng;               // seedelhető, tesztelhető
  readonly player: PlayerProfile;
  onFrame(cb: (now: number, dtMs: number) => void): Unsubscribe; // szünetben nem hív, dt ≤ 100 ms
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
  start(history: readonly TResult[]): number;               // kezdőszint egy új alkalom elején
  next(current: number, history: readonly TResult[]): number;
}

interface GestureProgression {           // 2 évesnek: szint helyett mozdulattípus
  next(history: readonly GestureAttempt[]): 'tap' | 'swipe' | 'drag';
}
```

### Platformréteg (megvalósítva, `src/app/core/`)
| Elem | Fájl | Megjegyzés |
|---|---|---|
| `Clock`, `PerformanceClock`, `FakeClock` | `core/clock.ts` | a `FakeClock` állapotgép-tesztekhez |
| `Rng`, `SeededRng` | `core/rng.ts` | mulberry32: `next`, `int`, `pick`, `shuffle` |
| `EventBus<TEvents>` | `core/event-bus.ts` | típusos, szinkron; egy handler hibája nem állítja meg a többit |
| `PointerRouter`, `layoutZones` | `core/input/pointer-router.ts` | tiszta logika: zóna a `pointerdown` helyéből, `pointerId`-kötés az elengedésig |
| `InputSurface`, `InputZone` | `core/input/input-surface.ts` | DOM-adapter; események: `down`/`move`/`up`/`cancel`; `t` = `event.timeStamp` (ugyanaz az időalap, mint a `performance.now()`, de a bemenet idejét adja) |
| `FrameScheduler` | `core/game/frame-scheduler.ts` | korlátos `dt`, szünet után az első képkocka `dt = 0` |
| `GameHost` | `core/game/game-host.ts` | Pixi v8, `resizeTo`, DPR ≤ 2, WebGL; 1 modul = `full`, 2 modul = `left`/`right` zóna; `visibilitychange` → szünet, folytatás csak koppintásra |
| `SoundService`, `WebAudioSoundService` | `core/sound/` | `SOUND_SERVICE` InjectionToken |
| `PlatformService` | `core/platform/platform.service.ts` | standalone-felismerés, `storage.persist()`, `?bongeszo=1` |

- A koordináták a `GameHost` felületén CSS-pixelek. A stage, az `InputZone` és a `bounds` ugyanabban a rendszerben van, a modul saját `Container`-e nincs eltolva.
- A `GameHost` a `games` inputot csak induláskor olvassa. Játékot váltani a komponens újralétrehozásával lehet.
- Közös játéknál a `GameHost` két modult kap. Mindkét modul rajza a saját zónájára van vágva (maszk), így ami kilóg (pl. átsétáló állat), nem lóg át a másik oldalra.
- **Kör vége:** a modul a `MODULE_FINISHED` (`'module.finished'`, payload `{ playerId }`) eseményt adja le a közös buszon. Ha minden modul jelzett, a `GameHost` leállítja őket, és a `finished` outputon kiadja a `SessionResult[]`-ot. A mentés, a szintlépés és a jutalom az oldal (shell) dolga, nem a modulé.

### Shell-útvonalak
| Útvonal | Guard | Tartalom |
|---|---|---|
| `/` | `standaloneGuard` | „Kezdjük!” (hang-unlock, új alkalom indul) → `/otthon` |
| `/telepites` | `installGuideGuard` | telepítési útmutató a szülőnek (Safari-tab); standalone módban a `/`-re visz, mert az iOS az útmutató URL-jét is elmentheti indulási címként. Alul hibakereső sor: felismert `display-mode`, `navigator.standalone`, útvonal |
| `/otthon` | `standaloneGuard`, `startedGuard` | szöveg nélküli csempék: Szobor (óvodás profilonként), Kukucs-Etetés (ha van húg és báty), Kert; lemenő nap; szülői kapu (fogaskerék) |
| `/jatek/szobor/:playerId` | `standaloneGuard`, `startedGuard` | Szobor egy játékosnak; a végén mentés, szintlépés, jutalom → `/kert` |
| `/jatek/kukucs` | `standaloneGuard`, `startedGuard` | Kukucs-Etetés: bal = első toddler, jobb = első preschool profil → `/kert` |
| `/kert` | `standaloneGuard`, `startedGuard` | közös kert, záró rituálé (jutalom lerakása húzással) |
| `/szulo` | `standaloneGuard` | szülői felület (csak a kapun át érhető el a UI-ból) |
| `/jatszoter` | `standaloneGuard`, `startedGuard` | fejlesztői játszótér: két zóna, koppintásra virág (link a szülői felületen) |

A `standaloneGuard` engedi a devet és a `?bongeszo=1` paramétert (`sessionStorage`: `jatekkert-allow-browser`), hogy a Pages-deploy asztali böngészőből is kipróbálható legyen. A `startedGuard` újratöltéskor a `/`-re visz, mert a hangot csak gesztus oldhatja fel.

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
  accuracy: number;          // (go-találat + visszatartott no-go/pillangó) / összes próba
  goHitRate: number;
  falseAlarmRate: number;
  distractorTapRate?: number;
  medianRtMs: number;
  postSwitchAccuracy?: number;
}
```

- A mérőszámokat a `statueMetrics(trials)` (`domain/statue/statue.metrics.ts`) számolja, egy helyen. Az anticipáció go-nál nem találat, no-go-nál téves riasztás. A pillangó visszatartása helyes válasz.
- A nehézséget a `StatueDifficulty` (`domain/difficulty/`) számolja, a `DifficultyService` a tárolt előzményekből (utolsó 10 kör) hívja. A félbehagyott kör nem számít. Feljebb lépni csak az aktuális szinten elért két egymást követő jó körrel lehet.

### Állapotgép (Szobor)
```
Intro → Practice → Trials ⇄ Paused → [RuleSwitch → SwitchPractice → Trials] → Outro → Done
Trials: ISI → Emerging(200ms) → Visible → Hiding(200ms) → next | Outro
```
- A próbasorozat generálása tiszta függvény: `(level, rng) → Stimulus[]`. Unit-tesztelhető az arányokra, a no-go korlátra és az első 3 go-ra.
- Az állapotgép a `Clock`-ot és az `Rng`-t a `GameContext`-ből kapja, így determinisztikusan tesztelhető.

## Útvonal (katicavezetés)
- `domain/path/path.geometry.ts`: `pathPoints(shape, box)` egyenletesen mintavételezett középvonalat ad (tiszta függvény, a képernyő méretéből). `nearestInWindow` csak a katica körüli ablakban keres, így a spirál és a hurok másik menetére nem lehet átugrani.
- `PathTracer`: egy útvonal (megfogás, követés, megállás, hazaérés, mérés: eltérés, megállások, fordulások, idő). `reshape()` elforgatás után arányosan áthelyezi a katicát.
- `PathRound`: 5 útvonal sorrendje, bemutató, hazaérkezés-szünet, kifutó, súgás 6 s tétlenség után. `PathResult` = `SessionResult` + `PathMetrics` + útvonalankénti `traces`.
- `PathDifficulty` a `DifficultyService`-ben; jutalom: ösvény-elem a kertbe (`REWARD_RULES`).
- Pixi: `games/path/` (`PathScene`, `PathGame`, `path.layout.ts`). Útvonal: `/jatek/utvonal/:playerId`, csempe az otthon képernyőn minden óvodás profilhoz.

## Kooperatív játék
A tervezett általános `CoopSession` helyett (egyelőre) egy konkrét, tiszta domain-objektum van: a `PeekFeedCoop` (`domain/peek/peek-feed.coop.ts`). Két `GameModule` osztozik rajta, az oldal (`PeekPage`) hozza létre és adja át mindkettőnek. Általánosítani az Almaszüretnél érdemes, amikor lesz második közös játék.

```ts
class PeekFeedCoop {                 // 12 állat, sorrend a báty Szobor-szintjéből (pillangó és szabálycsere nélkül)
  readonly events: EventBus<{ revealed; arrived; resolved; hint; done }>;
  get canReveal(): boolean;          // egyszerre egy állat van úton
  reveal(): CoopAnimal | null;       // húg: bokor → az állat elindul a sávon
  tick(dtMs: number): void;          // sáv: LANE_MS = 2400; 5 s tétlenség → 'hint'
  resolve(trial: StatueTrial): void; // báty: a próba lezárult
  get laneProgress(): number;        // 0..1, a két modul ebből rajzol (0–0,5 bal, 0,5–1 jobb)
}
```
- **Felfedő modul** (`games/peek/peek-revealer.game.ts`, bal): koppintás vagy söprés (`GestureProgression`) a bokorra; foglalt sávnál a bokor csak megrezzen. Az első felfedésig mutató kéz.
- **Válaszoló modul** (`games/peek/peek-responder.game.ts`, jobb): az `arrived` eseményre egy `TrialRunner`-próba indul (a Szoboré), a látható ablak a báty szintjének `visibleMs` + 500 ms. A reakcióidő a megérkezéstől számít. Ez a modul hajtja a sávot (`coop.tick`), hogy képkockánként pontosan egyszer lépjen.
- **`GestureProgression`:** 5 egymást követő befejezett koppintásos kör után söprés; ha egy söpréses körben legalább 3 segítség kellett, csendben visszavált koppintásra. A `SessionResult.level` a húgnál a mozdulat indexe.
- **Eredmény:** `PeekRevealerResult` (`reveals`, `hints`) és `PeekResponderResult` (Szobor-metrikák). Közös jutalom: egy állat, `earnedBy` = mindkét játékos.
- Két `InputZone` van a képernyő két felén. A `pointerdown` pozíciója dönti el, melyik zónáé az érintés, és a `pointerId` az elengedésig oda kötődik.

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

### Megvalósítás (3. lépés)
- **Tiszta logika** (`domain/world/world.logic.ts`, `domain/reward/`): `addPending` (idempotens), `placePending`, `moveItem`, `nextVariant` és `evaluateReward`. Bemenetük és kimenetük immutable állapot, a tesztekhez nem kell Angular.
- **Szabálytábla** (`REWARD_RULES`): Szobor → virág, Kukucs → állat, Útvonal → ösvény, Almaszüret → fa. A feltétel csak `completed`, mert a teljesítménytől nem függ, hány elem jár. A szabály nélküli játék (játszótér) nem ad jutalmat.
- **Nincs véletlen jutalom:** ha a szabály nem ad meg változatot, a `nextVariant` körbejár az elemtípus változatain a már megszerzett elemek száma alapján.
- **Közös kör:** egy elem jár, `earnedBy` = mindkét játékos. Elég, ha egyikük eredménye teljesíti a szabályt.
- **Zónák:** a nyílási sorrend rét → tópart → domb. A kapacitás `ZONE_CAPACITY` (12/12/16). Az a lerakás, amelyik megtölti a zónát, megnyitja a következőt, és a `place()` ezt visszaadja, hogy a UI ünnepelhessen. Teli vagy zárt zónába lerakni `WorldError`.
- **`WorldService`:** minden írás egy Promise-láncon sorosítva fut, és a signal csak a sikeres mentés után frissül. A jutalom kiértékelése (`addPendingFrom(build)`) a sorosított szakaszon belül történik, mert a változat a világ állapotától függ.
- **`SessionService.completeRound(results)`:** előbb elmenti a köröket játékosonként, aztán kiosztja a jutalmat. Ha a jutalom elbukik, a kör adatai akkor is megmaradnak. A jutalom `earnedFrom.sessionId`-je az első kör azonosítója.

### Kert és záró rituálé (6. lépés)
- `GardenScene` (`games/garden/garden.scene.ts`) nem `GameModule`: nincs eredménye, csak a `WorldService`-en át ír (`place`, `move`). Saját Pixi `Application`-t és `InputSurface`-t a `GardenPage` ad neki.
- A zónák egymás mellett vannak (`garden.layout.ts`, tiszta függvények, tesztekkel); a zárt zónát köd takarja, nyíláskor eloszlik.
- A kosárban az első lerakatlan jutalom ül; a gyerek maga húzza a helyére. Zárt, teli zóna vagy a kerten kívüli elengedés: a jutalom puhán visszaszáll a kosárba (nincs hibajelzés). 3 s tétlenség után mutató kéz.
- Lerakás után: `place` hang, ugrálás, csillogás; az állat körbesétál, más elemek körül pillangó repül. Zónanyitáskor `reward` hang.
- A már lerakott elem a saját zónáján belül áthelyezhető.

### Elrendezés és tájolás
- A `html`/`body` nem görget (`overflow: hidden`, `touch-action: none`), mert a játékoknál ez kell. A szöveges oldalak (szülői felület, telepítési útmutató) saját görgető konténerek a globális `.jk-scroll` osztállyal (`overflow-y: auto`, `touch-action: pan-y`).
- Az otthon csempéinek mérete a képernyőhöz igazodik (`--tile: clamp(130px, min(27vw, 32vh), 240px)`).
- Az iOS a manifest `orientation` értékét nem tartja be. Álló helyzetben a játékok és a kert fölé a `RotateHint` (`core/ui/`) kerül: egy elforduló iPad animáció, szöveg nélkül, tisztán CSS media queryvel.

## Képernyőidő és szülői felület (6. lépés)
- **`SessionTimer`** (`domain/parent/session-timer.ts`): az alkalom előtérben töltött idejét méri (`Clock`). Háttérben a mérés áll; 30 percnél hosszabb háttér után új alkalom kezdődik. `progress(limitMin)` → 0..1.
- **`ScreenTimeService`:** a timer + `visibilitychange`; a `progress` signal 5 másodpercenként frissül, nem képkockánként. A „Kezdjük!” indít új alkalmat, az otthon `ensureStarted()`-et hív.
- **Lejárat:** futó kört nem szakít meg. Az otthon képernyőn lement nap, alvó róka és csak a kert csempe marad.
- **Beállítások** (`SettingsService`): `soundEnabled` (azonnal a `SoundService.setEnabled`), `sessionLimitMin` (alapból 10). A korábbi `dailyLimitMin` kulcs átnevezve, mert a nap egy alkalmat mér, nem a napot.
- **Szülői kapu** (`domain/parent/parent-gate.ts` + `ParentGate` komponens): 2 s nyomva tartás a fogaskeréken, utána egy összeadás (két egyjegyű szám, 10 fölötti összeg), begépelt válasszal.
- **Szülői oldal:** mai játékidő (`SessionRepository.since`), gyerekenként egy dicsérő mondat (`praiseFor`, tiszta függvény: pontszám és negatív megfogalmazás nélkül), profilok (avatár, szín, korosztály; név nincs), hang és alkalom-hossz, mentés/visszatöltés, tartós tárolás állapota, SW-frissítés jelzése.

## Perzisztencia (Dexie)
```ts
db = new Dexie('jatekkert-v1');
db.version(1).stores({
  profiles: 'id',
  sessions: '++id, playerId, gameId, startedAt, [playerId+gameId+startedAt]',
  world:    'key',          // 'state' → WorldState
  settings: 'key',
});
```
- Minden kulcs és DB-név `jatekkert-` prefixet kap, mert a `<user>.github.io` origin közös.
- A sémát a Dexie `version(n).upgrade()` migrálja. A régi mentést soha nem dobjuk el.
- A `[playerId+gameId+startedAt]` összetett index a nehézség előzmény-lekérdezéséhez kell: egy játékos egy játékának utolsó N köre, rendezve.
- **Portok és adapterek:** a repository-interfészek a `domain/repositories.ts`-ben vannak (`ProfileRepository`, `SessionRepository`, `WorldRepository`, `SettingsRepository`, `SnapshotStore`). A Dexie-implementáció a `data/dexie-repositories.ts`-ben van, InjectionTokenek mögött (`provideDexieData()`). A tesztek a `data/testing/memory-repositories.ts` memóriás implementációját használják, ugyanazzal a szerződéssel.
- **Profil törlése:** a profil köreit is törli, egy tranzakcióban. A világ elemei maradnak, mert a közös kert közös emlék.
- A `StoredSession` = `SessionResult` + `id` + opcionális `details`. A Szobor a `StatueResult` összes mezőjét eltárolja, a próbákat is.
- **Export:** JSON `{ app: 'jatekkert', schemaVersion, exportedAt, profiles, sessions, world, settings }`, a fájlnév `jatekkert-mentes-ÉÉÉÉ-HH-NN.json`. iPaden `navigator.share({ files })` (a megszakítás nem hiba), fallbackként `<a download>`.
- **Import** (`domain/backup/backup.ts`):
  1. JSON-ellenőrzés és `app`-ellenőrzés.
  2. `schemaVersion`: újabb verzióból nem importálunk. Régebbiből a `MIGRATIONS` lépésenként hozza fel.
  3. Kézi validátor (nincs új függőség), útvonalas hibaüzenetekkel (`profiles[0].avatar: …`).
  4. Hivatkozási épség: ismétlődő profil, gazdátlan kör.
  5. `SnapshotStore.replaceAll`: egyetlen Dexie-tranzakció, hibánál semmi nem változik. A session-azonosítók megmaradnak, mert a jutalmak hivatkoznak rájuk.
  6. A profil- és világállapot újratöltése.
- Induláskor egy app initializer betölti a profilokat és a világot. IndexedDB-hiba esetén (pl. privát mód) az app üres állapottal indul, nem akad el.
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
- Manifest: `start_url` és `scope` = `./` (relatív, a `/jatekkert/` base-hez oldódik fel), `display: standalone`, `orientation: landscape`. iOS-hez `apple-touch-icon` és `apple-mobile-web-app-capable` meta. Az ikonokat az `npm run icons` generálja kódból.
- Standalone-ellenőrzés: `matchMedia('(display-mode: standalone)')`. Ha hamis, egy telepítési útmutató képernyő jön, játék nélkül.
- Frissítés: `SwUpdate.versionUpdates`, jelzés a szülői felületen, váltás a következő indításkor.

### GitHub Actions (`.github/workflows/deploy.yml`)
- Triggerek: push a `main`-re, `pull_request` és `workflow_dispatch`.
- `build` job: `npm ci` → `npm test` → `ng build --base-href /<repo>/` → `404.html` másolat → `upload-pages-artifact@v5`. A Node-verzió a `.nvmrc`-ből jön.
- `deploy` job: csak a `main`-en fut (`needs: build`), `deploy-pages@v5`. A `pages: write` és `id-token: write` jog csak ennél a jobnál van, a workflow szintjén `contents: read`.
- Lokálisan ugyanezt adja az `npm run build:pages`.

A repó **Settings › Pages** oldalán a Source legyen „GitHub Actions”.

## Docker (csak dev)
- `docker-compose.yml`: egy `web` szolgáltatás, `node:22.23-alpine` image, `npx ng serve --host 0.0.0.0 --poll 1000`. Bind mount, a `node_modules` named volume-ban, mert a host (macOS) és a konténer (Linux/musl) natív binárisai eltérnek.
- `docker/dev-entrypoint.sh`: az `npm ci` csak akkor fut, ha a `package-lock.json` hash-e eltér a volume-ban tárolt stamptől. Így az `up` gyors, és lockfile-váltás után sem marad elavult a `node_modules`.
- Teszt konténerben: `docker compose run --rm web npm test`.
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
- A repository-k Dexie-tesztje `fake-indexeddb`-vel. Ezt a `src/test-setup.ts` (`angular.json` → `test.options.setupFiles`) tölti be globálisan, mert a Dexie modul-betöltéskor rögzíti az `indexedDB`-t.
- A szolgáltatás-tesztek (`services/*.spec.ts`) memóriás repository-val futnak (`provideMemoryData()`).
- A Pixi-rendering manuális teszt iPaden.

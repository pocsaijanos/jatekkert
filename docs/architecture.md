# Játékkert – architektúra

## Áttekintés
Statikus PWA backend nélkül. A repó `pocsaijanos/jatekkert`, így a Pages címe `https://pocsaijanos.github.io/jatekkert/`, a `base-href` értéke `/jatekkert/`. Minden adat az eszközön marad (IndexedDB). A GitHub Pages szolgálja ki, a GitHub Actions deployol.

```
shell/     Angular: útvonalak, oldalak, játékkatalógus és -gyár, szülői felület
  │ GameModule[]                    ▲ GameResult[]
games/     Pixi: BaseGame + PaperScene leszármazottak (statue, path, peek, harvest)
  │                                 services/  RoundService · SettingsService · ScreenTimeService · BackupService
domain/    tiszta TypeScript: állapotgépek, mérés, nehézség, portok, mentésformátum
data/      a portok Dexie-adaptere (IndexedDB)
core/      platform: Clock, Rng, EventBus, bemenet, GameHost, hang
art/       a látvány leírása adatként: paletta, papírfigurák, táj (Pixi- és Angular-mentes)
```
- A `domain/` és az `art/` nem függ keretrendszertől. A `games/` nem tud a shellről, a szolgáltatásokról és a tárolásról.
- Új játék: eredménytípus (`domain/results.ts`, `GAME_IDS`), `BaseGame`-leszármazott, egy bejegyzés a `shell/game-catalog.ts`-ben és egy gyár a `shell/game-factory.ts`-ben. Új oldal és új útvonal nem kell.

## Fő interfészek
```ts
type GameId = 'statue' | 'path' | 'peek-reveal' | 'peek-respond'
  | 'harvest-shake' | 'harvest-sort'; // a közös játékok két szerepe két modul

interface GameContext {
  readonly stage: Container;
  readonly bounds: Rect;           // élő getter, átméretezéskor változik
  readonly sound: SoundService;
  readonly clock: Clock;
  readonly input: InputZone;
  readonly rng: Rng;
  onFrame(cb: (now: number, dtMs: number) => void): Unsubscribe; // szünetben nem hív, a dt korlátos
  finish(): void;                  // a modul köre véget ért
}

interface GameModule<TResult extends GameResult = GameResult> {
  readonly id: GameId;
  start(ctx: GameContext): void;   // a szintet és a bemutatót a konstruktor kapja
  pause(): void;
  resume(): void;
  stop(): TResult;
}

interface SessionResult { gameId; startedAt; durationMs; level; completed; levelUp }
type GameResult = StatueResult | PathResult | PeekRevealerResult | PeekResponderResult
  | HarvestShakerResult | HarvestSorterResult; // gameId szerint megkülönböztetve
type ResultOf<G extends GameId> = ...;                     // history('path') → PathResult[]
```
- **`BaseGame`** (`games/shared/base-game.ts`): sablonmetódus. Kezeli az időmérést és a feliratkozásokat, a játék az `onStart()`-ot és a `result(timing)`-ot írja meg.
- **`PaperScene`** (`games/shared/paper-scene.ts`): minden jelenet alapja. Ad tájat, effektréteget, mutató kezet, `Tweener`-t és átméretezés-figyelést, valamint a közös mozdulatokat (etetés, nyújtózás, csillogás, tánc).
- **`Tweener`:** játékidőben (dt) számol, ezért szünetben áll, és onnan folytatódik.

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
- **Kör vége:** a modul `ctx.finish()`-t hív. Ha minden modul jelzett, a `GameHost` leállítja őket, és a `finished` outputon kiadja a `GameResult[]`-ot. A mentés a `GamePage` és a `RoundService` dolga. A szünet-képernyő házikó gombja (`quit`) mentés nélkül visz haza.

### Shell-útvonalak
| Útvonal | Guard | Tartalom |
|---|---|---|
| `/` | `standaloneGuard` | „Kezdjük!” (hang-unlock, új alkalom indul) → `/otthon` |
| `/telepites` | `installGuideGuard` | telepítési útmutató a szülőnek (Safari-tab); standalone módban a `/`-re visz, mert az iOS az útmutató URL-jét is elmentheti indulási címként. Alul hibakereső sor: felismert `display-mode`, `navigator.standalone`, útvonal |
| `/otthon` | `standaloneGuard`, `startedGuard` | játékonként egy szöveg nélküli csempe a katalógusból; lemenő nap; szülői kapu (fogaskerék) |
| `/jatek/:slug` | `standaloneGuard`, `startedGuard`, `gameGuard` | bármelyik játék egy köre (`szobor`, `utvonal`, `kukucs`, `szuret`), a végén mentés → `/otthon` |
| `/szulo` | `standaloneGuard` | szülői felület (csak a kapun át érhető el a UI-ból) |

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

### Állapotgép (Szobor)
```
Intro → Practice → Trials ⇄ Paused → [RuleSwitch → SwitchPractice → Trials] → Outro → Done
Trials: ISI → Emerging(200ms) → Visible → Hiding(200ms) → next | Outro
```
- A próbasorozat generálása tiszta függvény: `(level, rng) → Stimulus[]`. Unit-tesztelhető az arányokra, a no-go korlátra és az első 3 go-ra.
- Az állapotgép a `Clock`-ot és az `Rng`-t a `GameContext`-ből kapja, így determinisztikusan tesztelhető.

## Útvonal (katicavezetés)
- `domain/path/path.shapes.ts`: formánként egy rajzoló függvény; a `routePoints(route, box)` egyenletesen mintavételezett középvonalat ad (tiszta függvény, a képernyő méretéből). Új forma: egy név a `PATH_SHAPES`-ben, egy függvény itt, és felvétel egy szint készletébe; a tesztek automatikusan ráfutnak.
- `domain/path/path.routes.ts`: `pickRoutes(level, rng)` sorsolja ki a kör 5 útvonalát. A játék induláskor egyszer sorsol, ezért elforgatás után is ugyanaz a pálya marad.
- `domain/path/path.geometry.ts`: közös műveletek (mintavételezés, lekerekítés, simítás). A `nearestInWindow` csak a katica körüli ablakban keres, így a spirál, a hurok és a nyolcas másik ágára nem lehet átugrani.
- `PathTracer`: egy útvonal (megfogás, követés, megállás, hazaérés, mérés: eltérés, megállások, fordulások, idő). `reshape()` elforgatás után arányosan áthelyezi a katicát.
- `PathRound`: 5 útvonal sorrendje, bemutató, hazaérkezés-szünet, kifutó, súgás 6 s tétlenség után. `PathResult` = `SessionResult` + `PathMetrics` + útvonalankénti `traces`.
- Pixi: `games/path/` (`PathScene`, `PathGame`, `path.layout.ts`).

## Kooperatív játék
A közös játékok váza a `LaneCoop<TItem>` (`domain/coop/lane-coop.ts`), absztrakt osztály: a bal oldal elindít egy elemet, az átér a sávon, a jobb oldal dönt róla. Két `GameModule` osztozik egy példányon, a játékgyár (`game-factory.ts`) hozza létre. Egymásról a modulok nem tudnak, csak a közös objektum eseményeiről.

```ts
abstract class LaneCoop<TItem> {
  readonly events: EventBus<{ revealed; arrived; resolved; hint; outro; done }>;
  get canReveal(): boolean;          // egyszerre egy elem van úton
  reveal(): TItem | null;            // bal oldal
  tick(dtMs: number): void;          // sáv: LANE_MS = 2400; 5 s tétlenség → 'hint'
  get laneProgress(): number;        // 0..1, a két modul ebből rajzol (0–0,5 bal, 0,5–1 jobb)
  protected completeCurrent(): void; // a leszármazott hívja, ha megszületett a döntés
  protected hold(ms: number): void;  // közjáték (szabálycsere): addig nem indul új elem
}
class PeekFeedCoop extends LaneCoop<CoopAnimal> { resolve(): void }          // a próba lezárult
class HarvestCoop  extends LaneCoop<Fruit>      { place(basket): boolean }   // rossz kosárnál hamis
```
- A sávot mindig a jobb oldali modul hajtja (`coop.tick`), hogy képkockánként pontosan egyszer lépjen.
- A bal oldal mozdulatát a `games/shared/reveal-input.ts` (`RevealInput`) kezeli mindkét játékban.
- **Határ:** ez a váz egy elem–egy döntés játékokra jó. A Kapunyitó folyamatos nyomva tartás, oda várhatóan külön objektum kell; ne ezt feszítsük szét.

### Kukucs-Etetés
- **Felfedő modul** (`games/peek/peek-revealer.game.ts`, bal): koppintás vagy söprés (`GestureProgression`) a bokorra; foglalt sávnál a bokor csak megrezzen. Az első felfedésig mutató kéz.
- **Válaszoló modul** (`games/peek/peek-responder.game.ts`, jobb): az `arrived` eseményre egy `TrialRunner`-próba indul (a Szoboré), a látható ablak a Szobor szintjének `visibleMs` + 500 ms. A reakcióidő a megérkezéstől számít.
- **`GestureProgression`:** 5 egymást követő befejezett koppintásos kör után söprés; ha egy söpréses körben legalább 3 segítség kellett, csendben visszavált koppintásra. A `peek-reveal` és a `harvest-shake` körök `level` mezője a mozdulat indexe, az előzményük közös.
- **Eredmény:** `PeekRevealerResult` (`reveals`, `hints`) és `PeekResponderResult` (Szobor-metrikák).

### Almaszüret
- `domain/harvest/harvest.sequence.ts`: `generateFruits(level, rng, total)` tiszta függvény. Kosaranként egyenletes; `mixed` szinten a másik tulajdonság is az, de független, így nem árulja el a megoldást.
- `HarvestCoop`: a `sorting` busz eseményei `sorted`, `returned`, `help`, `ruleSwitch`. A segítés időzítése itt van, nem a jelenetben, ezért tesztelhető.
- `HarvestDifficulty`: az elsőre jó kosarak aránya (≥ 0,8 fel, < 0,6 le).
- `HarvestSorterGame`: egyszerre egy ujj foghatja a gyümölcsöt; szünetnél és `cancel`-nél a gyümölcs visszagurul.
- A `PARTNER_ROLES` (`domain/model.ts`) sorolja fel a jobb oldali szerepeket, ezek ideje nem adódik a mai játékidőhöz.
- Az új `GameId`-k nem igényelnek Dexie- vagy mentésfájl-verziót. Régebbi app viszont nem tudja visszatölteni az ilyen kört tartalmazó mentést.

### Bemeneti zónák
- Két `InputZone` van a képernyő két felén. A `pointerdown` pozíciója dönti el, melyik zónáé az érintés, és a `pointerId` az elengedésig oda kötődik.

## Nehézség és kör-lezárás
- Játékonként **egy közös szint** van az eszközön, profil nincs. Külön tárolt „aktuális szint” sincs: a mentett körökből számolódik, így nem csúszhat el tőlük.
- **`LevelStrategy<TResult>`** (`domain/difficulty/`): absztrakt osztály. A játék csak azt adja meg, mi a jó (`isGood`) és mi a nehéz (`isHard`) kör.
  - `next(current, history)`: két egymást követő jó kör után feljebb, egy nehéz után lejjebb.
  - `levelFor(history, now)`: a most induló kör szintje. Csak új alkalom elején (30 percnél hosszabb szünet után) indul eggyel lejjebb, bemelegítésnek.
  - Korábbi hiba: a visszalépés minden körnél megtörtént, ezért hibátlan játékkal sem lehetett feljebb jutni. Több körös regressziós teszt védi.
- **`RoundService`:** `start(gameId)` (szint, bemutató 7 nap szünet után), `gesture()`, `complete(results)` (szintlépés jelölése, mentés), `today()`. Tárolási hiba nem állítja meg a gyereket: olvasásnál 1. szinttel indul, mentésnél a hiba a konzolra kerül, és a játék hazavisz.
- **Jutalom nincs tárolva.** A kör a játék saját záró jelenetével ér véget (`OUTRO_MS`, `PATH_OUTRO_MS`, `COOP_OUTRO_MS`: 5 s).

## Látvány (`art/`)
- **Egy leírás, két megjelenítő:** a figura papírrétegek listája (`Layer`: SVG path, szín, vetett árnyék). A játékokban a `games/shared/paper.ts` (Pixi), az Angular-oldalakon a `PaperFigure` (SVG), az ikonoknál a `scripts/make-icons.mjs` rajzolja ki.
- **Egy paletta:** `art/palette.ts`. A CSS ugyanezt `--jk-*` változóként kapja (`applyPalette`, app initializer).
- **WCAG AA tesztből:** a `palette.spec.ts` minden figurát minden háttérréteggel összemér (≥ 3:1), a szövegpárokat is (≥ 4,5:1). Új figura vagy szín a tesztlistába is kerüljön be.

### Elrendezés és tájolás
- A `html`/`body` nem görget (`overflow: hidden`, `touch-action: none`), mert a játékoknál ez kell. A szöveges oldalak (szülői felület, telepítési útmutató) saját görgető konténerek a globális `.jk-scroll` osztállyal (`overflow-y: auto`, `touch-action: pan-y`).
- Az otthon csempéinek mérete a képernyőhöz igazodik (`--tile: clamp(150px, min(40vw, 36vh), 340px)`), két oszlopban.
- Az iOS a manifest `orientation` értékét nem tartja be. Álló helyzetben a játékok fölé a `RotateHint` (`core/ui/`) kerül: egy elforduló iPad animáció, szöveg nélkül, tisztán CSS media queryvel.

## Képernyőidő és szülői felület (6. lépés)
- **`SessionTimer`** (`domain/parent/session-timer.ts`): az alkalom előtérben töltött idejét méri (`Clock`). Háttérben a mérés áll; 30 percnél hosszabb háttér után új alkalom kezdődik. `progress(limitMin)` → 0..1.
- **`ScreenTimeService`:** a timer + `visibilitychange`; a `progress` signal 5 másodpercenként frissül, nem képkockánként. A „Kezdjük!” indít új alkalmat, az otthon `ensureStarted()`-et hív.
- **Lejárat:** futó kört nem szakít meg. Az otthon képernyőn lement nap és egy alvó maci marad, csempe nincs.
- **Beállítások** (`SettingsService`): `soundEnabled` (azonnal a `SoundService.setEnabled`), `sessionLimitMin` (alapból 10).
- **Szülői kapu** (`domain/parent/parent-gate.ts` + `ParentGate` komponens): 2 s nyomva tartás a fogaskeréken, utána egy összeadás (két egyjegyű szám, 10 fölötti összeg), begépelt válasszal.
- **Szülői oldal** (`shell/parent/`, négy önálló rész): frissítés jelzése; mai játékidő és játékonként egy dicsérő mondat (`praises`, tiszta függvény, pontszám és negatív megfogalmazás nélkül); hang és alkalom-hossz; mentés és visszatöltés. A közös kör két eredményt ment, de a játékidőben egyszer számít.

## Perzisztencia (Dexie)
```ts
db = new Dexie('jatekkert-v1');
db.version(1).stores({ profiles, sessions, world, settings });  // 2026-12-20-i séma, nem szabad átírni
db.version(2).stores({
  profiles: null, world: null,                                  // törölt táblák
  sessions: '++id, startedAt, [gameId+startedAt]',
}).upgrade(...);                                                // migrateSessionV1 soronként
```
- **v1 → v2:** a körök és a beállítások megmaradnak, a profilok és a kert végleg törlődnek. A `peek-feed` körökből `peek-reveal` vagy `peek-respond` lesz, a `playerId` kimarad.
- Minden kulcs és DB-név `jatekkert-` prefixet kap, mert a `<user>.github.io` origin közös.
- A sémát a Dexie `version(n).upgrade()` migrálja. A v1-es mentésfájl továbbra is betölthető.
- A `[gameId+startedAt]` összetett index a nehézség előzmény-lekérdezéséhez kell: egy játék utolsó N köre, rendezve.
- **Portok és adapterek:** a repository-interfészek a `domain/repositories.ts`-ben vannak (`SessionRepository`, `SettingsRepository`, `SnapshotStore`). A Dexie-implementáció a `data/dexie-repositories.ts`-ben van, InjectionTokenek mögött (`provideDexieData()`). A tesztek a `data/testing/memory-repositories.ts` memóriás implementációját használják, ugyanazzal a szerződéssel.
- A `StoredSession` = `GameResult` + `id`. A Szobor a próbákat, az Útvonal a húzások összesítését is eltárolja.
- **Export:** JSON `{ app: 'jatekkert', schemaVersion, exportedAt, sessions, settings }`, `schemaVersion: 2`, a fájlnév `jatekkert-mentes-ÉÉÉÉ-HH-NN.json`. iPaden `navigator.share({ files })` (a megszakítás nem hiba), fallbackként `<a download>`.
- **Import** (`domain/backup/backup.ts`):
  1. JSON-ellenőrzés és `app`-ellenőrzés.
  2. `schemaVersion`: újabb verzióból nem importálunk. Régebbiből a `BACKUP_MIGRATIONS` lépésenként (ugyanazzal a `migrateSessionV1`-gyel, mint az adatbázis) hozza fel.
  3. Kézi validátor (nincs új függőség), útvonalas hibaüzenetekkel (`sessions[0].gameId: …`).
  4. `SnapshotStore.replaceAll`: egyetlen Dexie-tranzakció, hibánál semmi nem változik.
  5. A beállítások újratöltése.
- Induláskor egy app initializer betölti a beállításokat. IndexedDB-hiba esetén (pl. privát mód) az app alapbeállításokkal indul, nem akad el.
- Induláskor `navigator.storage.persist()`.

## Hang (SoundService)
Nincs beszéd, narráció vagy hangfájl. Csak szintetizált effekthangok szólnak, a minta az `auto-versenyzo` repó `src/services/AudioService.ts` fájlja.
```ts
type SoundName = 'tap' | 'feed' | 'sleepHum' | 'stretch' | 'peek' | 'arrive' | 'ruleSwitch' | 'reward';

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
  - `StatueMachine`, `PathRound`, `LaneCoop`-leszármazottak fake clockkal;
  - `LevelStrategy`, több egymást követő körrel is;
  - paletta-kontraszt;
  - v1 → v2 migráció (adatbázis és mentésfájl), export/import körút.
- A repository-k Dexie-tesztje `fake-indexeddb`-vel. Ezt a `src/test-setup.ts` (`angular.json` → `test.options.setupFiles`) tölti be globálisan, mert a Dexie modul-betöltéskor rögzíti az `indexedDB`-t.
- A szolgáltatás-tesztek (`services/*.spec.ts`) memóriás repository-val futnak (`provideMemoryData()`).
- A Pixi-rendering manuális teszt iPaden.

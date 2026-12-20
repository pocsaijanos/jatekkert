# Handoff – Játékkert

Írva: 2026-12-20, egy claude.ai-beszélgetés alapján. Minden állítás az írás idején volt igaz. A repó vagy az eszközök állapotát cselekvés előtt ellenőrizd.

## Kontextus
- A fejlesztő backend- és architektúra-fókuszú (Express, Angular, Docker). A frontendet egyszerű, stabil, best practice-alapú megoldásokkal szereti.
- A célközönség a saját két gyereke: egy 4 éves fiú (báty) és egy 2 éves lány (húg).
- Az eszköz iPad, az app PWA a GitHub Pages-en (publikus repó), backend nélkül.

## Eldöntve
- Statikus PWA: Angular shell + PixiJS játékok + Dexie (IndexedDB). Nincs backend és nincs fiók.
- Hosting: GitHub Pages, Actions-deploy, `--base-href /<repo>/`, `404.html` fallback.
- Közös, gyarapodó világ („Játékkert”). Az új elemet a gyerek **szabadon** helyezi el.
- Motiváció: azonnali visszajelzés, közös világ, záró rituálé. Nincs streak, véletlen jutalom vagy időnyomás.
- Szobor: Go/No-Go 5 szinttel, a **szabálycsere már az MVP része**.
- Hang: **nincs beszéd és nincs TTS** (a fejlesztő döntése, 2026-12-20). Csak szintetizált effekthangok szólnak (`SoundService`), a minta az `auto-versenyzo` repó `AudioService`-e.
- Grafika: kódban rajzolt vektoros formák az MVP-hez.
- Repó: `pocsaijanos/jatekkert`, `base-href`: `/jatekkert/`.
- Két gyerek egymás mellett, egy iPaden: a bal oldal a húgé, a jobb a bátyé. A közös játékok aszimmetrikus szerepekkel működnek.
- Közös játékok: **Kukucs-Etetés** és **Almaszüret**.
- Ütemezés:
  - 1. fázis (MVP): Szobor + Kukucs-Etetés.
  - 2. fázis: Útvonal + Almaszüret.
  - 3. fázis: Kapunyitó, kamera.

## Nyitott kérdések (a fejlesztőtől kérdezd meg, ha szükséges)
- Kell-e egyszemélyes játék a húgnak később (például Kukucs egyedül)? A fejlesztő még nem döntött.

## 1. fázis – teendők sorrendben
1. **Projekt váza** – *kész és deployolva (2026-12-20), az iPad-teszt hiányzik*
   - Angular 22 app (`jatekkert`), standalone, zoneless, strict mód, `@angular/pwa`, Vitest. ✓
   - `docker-compose.yml` (dev), `.github/workflows/deploy.yml` (lásd `architecture.md`). ✓ A dev-konténert a cloud-sessionben nem tudtuk elindítani (Docker Hub rate limit), csak a compose-konfig és az entrypoint logikája lett ellenőrizve.
   - Egy „Hello” oldal (virág + futási mód kijelzése). Lokálisan `/jatekkert/` alatt ellenőrizve: a service worker regisztrál, a manifest betölt. A `main` deployolva van: https://pocsaijanos.github.io/jatekkert/. **Hátravan:** iPad-teszt (HTTPS, kezdőképernyő, a „Kezdőképernyőről fut ✓” felirat).
   - Pages-beállítás, buktatók: (1) a Settings › Pages Source legyen „GitHub Actions”, különben a `deploy-pages` 404-et ad. (2) A `github-pages` environment a Pages bekapcsolásakor az akkori alapértelmezett ágat jegyzi be fix deploy-szabályként. Ha az nem a `main`, a deploy „Branch "main" is not allowed” hibával bukik el. Ilyenkor a Settings › Environments › github-pages alatt kell felvenni a `main`-t.
2. **Platformréteg** – *kész (2026-12-20), az iPad-teszt hiányzik: `/jatszoter`*
   - `GameHostComponent` (Pixi Application, zoneless, resize, DPR).
   - `Clock`, `Rng` (seedelhető), `EventBus`, `InputZone` (Pointer Events, két zóna).
   - `SoundService` interfész, `WebAudioSoundService` és egy „Kezdjük!” unlock-képernyő.
   - Standalone-ellenőrzés, telepítési útmutató képernyő, `storage.persist()`.
   - Ellenőrizve: 55 unit teszt, valamint Playwright-futás a prod buildön `/jatekkert/` alatt (telepítési útmutató, Kezdjük!, két zóna, szünet és folytatás).
   - **iPad-teszt listája:** a hang megszólal-e (a némító kapcsolóval is), két kéz egyszerre a két oldalon, átcsúszó ujj, háttérbe tétel és visszatérés, elforgatás, valamint a virágok mérete a gyerek ujjához képest.
   - Eltérések a tervtől: a `GameContext` kapott egy `onFrame()`-et (a képkocka-ciklus a hosté, így szünetben áll), a `bounds` élő getter, és a `GameId` kiegészült a `playground` értékkel.
3. **Perzisztencia és domain** – *kész (2026-12-20)*
   - Dexie séma (`jatekkert-v1`), repository-k.
   - `ProfileService` (két profil, `ageBand`, avatar).
   - `RewardService`, `WorldService` (`pendingRewards`, szabad lerakás), `DifficultyService`.
   - Export és import (`navigator.share`, validálás).
   - Ellenőrizve: 139 unit teszt (domain, Dexie fake-indexeddb-vel, szolgáltatások memóriás tárolóval). A prod buildben létrejön a `jatekkert-v1` adatbázis.
   - Rétegek: `domain/` (tiszta TS, portok), `data/` (Dexie-adapterek, tokenek), `services/` (Angular, signalok).
   - Még nincs UI hozzá: a profilválasztó és a szülői felület (export, import) a 6. lépésben jön, a jutalom lerakása a világjelenettel.
   - Nyitott (a 4–5. lépésben eldöntendő): a `GestureProgression` (a 2 éves mozdulat-progressziója) és a `ScreenTimeService` (lemenő nap) még nincs meg.
4. **Szobor**
   - Próbasorozat-generátor (tiszta függvény + tesztek).
   - `StatueStateMachine` (fake clock tesztek), szabálycsere.
   - Pixi-jelenet egyszerű vektoros vagy placeholder grafikával, visszajelző animációkkal.
   - `StatueResult` mentése, adaptív szint.
5. **Kukucs-Etetés**
   - `CoopSession`, közös sáv, két `InputZone`.
   - Húg oldala: bokor koppintásra, állat felbukkanása effekthanggal, átsétál a sávon.
   - Báty oldala: a Szobor logikájának újrahasznosítása, reakcióidő a megérkezéstől.
   - Két `SessionResult`, közös jutalom (`earnedBy: [húg, báty]`).
6. **Világ és rituálé**
   - `WorldScene`: zónák, elemek, drag-and-drop lerakás.
   - Záró rituálé: az új elem lerakása, a figura körbesétál.
   - Szülői felület (kapu mögött): profilok, napi idő, egymondatos dicséret, export.

## Javasolt skillek a következő sessionhöz
- `tdd` – az állapotgéphez, a generátorhoz és a domain-szolgáltatásokhoz.
- `codebase-design` – a modulhatárokhoz (`GameModule`, `CoopSession`).
- `grill-me` – ha egy nyitott kérdést tisztázni kell a fejlesztővel.
- `code-review` – egy-egy lépés lezárásakor.
- `frontend-design` – a világ és a játékok vizuális irányához.

## Források
- WHO 2019 – képernyőidő 2–4 évesen ≤ 1 óra/nap.
- Kutatások szerint a túlzott érintőképernyő-használat ronthatja a finommotorikát. A rajzolás ujjal viszont segítheti a betűtanulást. Emiatt rövidek a körök, és a hangsúly a gátláson és az útvonalkövetésen van.
- Joint Media Engagement: a lassú tempó, a külön szerepek és a közös testhelyzet segítik a közös játékot (Microsoft Research, Joan Ganz Cooney Center).
- WebKit: a kezdőképernyős web app külön tárolót kap, és nem vonatkozik rá a 7 napos törlés.

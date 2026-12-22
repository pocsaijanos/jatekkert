# Handoff – Játékkert

Írva: 2026-12-20, egy claude.ai-beszélgetés alapján. Minden állítás az írás idején volt igaz. A repó vagy az eszközök állapotát cselekvés előtt ellenőrizd.

## Kontextus
- A fejlesztő backend- és architektúra-fókuszú (Express, Angular, Docker). A frontendet egyszerű, stabil, best practice-alapú megoldásokkal szereti.
- A célközönség a saját két gyereke: egy 4 éves fiú (báty) és egy 2 éves lány (húg).
- Az eszköz iPad, az app PWA a GitHub Pages-en (publikus repó), backend nélkül.

## Eldöntve
- Statikus PWA: Angular shell + PixiJS játékok + Dexie (IndexedDB). Nincs backend és nincs fiók.
- Hosting: GitHub Pages, Actions-deploy, `--base-href /<repo>/`, `404.html` fallback.
- **2026-12-22, a fejlesztő döntése:** nincs profilkezelés, nincs kert és nincs gyűjthető jutalom. A korábbi közös világ kikerült.
- Motiváció: azonnali visszajelzés és záró jelenet a játékban. Nincs streak, véletlen jutalom vagy időnyomás.
- Látvány: papírkivágás (rétegek, árnyék, sötét háttér, világos figurák), WCAG AA.
- Nehézség: automatikus, játékonként egy közös szinttel.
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

## Történet
Az alábbi lépések a készítés idejét írják le. A profilra, a kertre és a jutalomra vonatkozó részek (3., 6., 8. lépés) már nem érvényesek, lásd a 9. lépést.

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
   - A UI (profilok, export/import, lerakás) a 6. lépésben készült el.
4. **Szobor** – *kész (2026-12-20), az iPad-teszt hiányzik*
   - Próbasorozat-generátor, `TrialRunner`, `StatueMachine` (fake clock tesztek), szabálycsere, figyelem-visszahívás 3 kihagyás után.
   - Pixi-jelenet vektoros grafikával, visszajelző animációkkal; `StatueResult` mentése, adaptív szint (`nextLevelWith`).
   - Eltérések: a `TrialRunner` csak a látható ablakban fogad koppintást (az előbukkanás alatti anticipáció, az eltűnés alatti nem számít). A kör végét a `MODULE_FINISHED` esemény és a `GameHost.finished` output jelzi.
5. **Kukucs-Etetés** – *kész (2026-12-20), az iPad-teszt hiányzik*
   - `PeekFeedCoop` (a tervezett általános `CoopSession` helyett konkrét objektum, lásd `architecture.md`), `GestureProgression`, két modul, `PeekPage`.
   - Közös jutalom (`earnedBy: [húg, báty]`). A modulok rajza a saját zónájukra van vágva.
6. **Világ, rituálé, otthon, szülői felület** – *kész (2026-12-20), az iPad-teszt hiányzik*
   - `/otthon` csempékkel, `/kert` (`GardenScene`: húzásos lerakás, köd, ünneplés, áthelyezés), `/szulo` kapu mögött.
   - Lemenő nap (`SessionTimer`, `ScreenTimeService`), búcsú-állapot; `SettingsService`; dicsérő mondat; export/import a felületen.
   - Ellenőrizve: 191 unit teszt; Playwright a prod buildön `/jatekkert/` alatt: Kezdjük! → otthon, kapu (rövid nyomás nem nyit, rossz válasz új kérdést ad), két profil, csempék, Szobor és Kukucs indul (az állat átsétál), lerakás húzással a rétre (IndexedDB-ben ellenőrizve), haza; gyorsított órával a búcsú-állapot. Konzolhiba nem volt.

- **iPad-hiba (2026-12-20):** kezdőképernyőről indítva is a „Tedd a kezdőképernyőre” oldal jött. Valószínű ok: az ikon az útmutató oldalon állva lett hozzáadva, és az iOS ezt az URL-t indítja. Javítás: `installGuideGuard`. Ez nem volt elég: a hibakereső sor szerint `mód: browser`, `navigator.standalone: true`, útvonal `/jatekkert/telepites`, vagyis a guard indításkor még nem látta a standalone jelzést. Második javítás: az útmutató a megjelenés után (rögtön, 300 ms és 1,5 s múlva, valamint `pageshow`-ra) újra ellenőriz, és a kezdőre visz. A hibakereső sor az indításkori eredményt is kiírja (`indításkor:`).

7. **Útvonal (katicavezetés)** – *kész (2026-12-21), az iPad-teszt hiányzik*
   - 2. fázisból előrehozva, a fejlesztő kérésére. Domain tesztekkel (geometria, követés, kör, nehézség), Pixi-jelenet, oldal, csempe.
   - Ellenőrizve: 222 unit teszt; Playwright a prod buildön: egy teljes kör egérhúzással (5 útvonal, egy szándékos lecsúszás), mentés (`meanDeviation`, `stops`, `traces`), utána a kert. Konzolhiba nem volt.
   - iPaden figyelni: a katica megfogása és húzása ujjal, a lecsúszás tűrése (`OFF_PATH_FACTOR` 1,5), az útszélességek és a formák nehézsége.
   - **iPad-hiba (2026-12-21):** a katica a cikcakk csúcsán elakadt. Ok: a sarkot levágó ujj azonnal túllépte a tűrést (1,5 × félszélesség), a katica megállt, és újrafogás után ugyanott megint. A követési ablak (90 px előre) a csúcs után nem érte el a folytatást, a vég közelében pedig a 0,99-es haladás nem számított célba érésnek. Javítás: lekerekített csúcsok (Chaikin, 3 iteráció), 300 ms türelmi idő a lecsúszásnál (3 × félszélesség felett azonnali megállás), 160 px előre-ablak, 36 px-es célzóna. Szimulációval: 8 forma/szélesség × 12 sarokvágó ujjpálya mind célba ér, megállás nélkül.

8. **Kert: WCAG AA kontraszt** – *kész (2026-12-21)*
   - Visszajelzés: a lerakási zónák színei rosszak, a három doboz tartalma elmosódik. Mérve a régi párok 1,06–2,15:1 között voltak (a WCAG 1.4.11 nem-szöveges kontrasztja 3:1-et kér).
   - Javítás: minden grafikus elem sötét körvonalat kap (`INK` #3d4a3a, a `art.ts`-ben `OUTLINE`/`ITEM_OUTLINE`), a zónák telítettebb kitöltést. Mért arányok: körvonal/ég 8,05, körvonal/rét 5,53, körvonal/tó 5,60, körvonal/domb 5,77, víz/tópart 3,21, zárt zóna/ég 3,77, felhő/zárt zóna 4,39, kosár/ég 3,16. A zárt zóna fehér köd helyett átlátszatlan szürkéskék, éles fehér felhőkkel.
   - A körvonal az állatokon (Szobor, Kukucs) is megjelenik.

9. **Teljes refaktor** – *kész (2026-12-22), az iPad-teszt hiányzik*
   - Kikerült: profilok, kert, jutalom, játszótér. Új: `art/` réteg, `RoundService`, `BaseGame` és `PaperScene`, egyetlen `GamePage`, záró jelenetek.
   - Adat: Dexie v2 és mentésfájl v2, a körök megmaradnak. **A profilok és a kert az első indításkor végleg törlődnek.**
   - Javított hibák: a szint soha nem nőtt (minden kör új alkalomnak számított); mentési hibánál befagyott a képernyő; az Útvonal szintlépése a Szobor dicséretét kapta; a közös kör ideje kétszer számított. A 8. lépés állítása, hogy minden elem megfelel a kontrasztnak, nem volt igaz (út/rét 1,19, kész levél/rét 2,18, fehér szöveg a zöld gombon 2,80); ezt most teszt őrzi.
   - Ellenőrizve: unit tesztek; Playwright a prod buildön: mindhárom játék végigjátszva, v1-es adatbázis migrálva.

10. **Almaszüret** – *kész (2026-12-22), az iPad-teszt hiányzik*
   - Közös váz: `LaneCoop`, ezt használja a Kukucs is. Új rajzok: `art/orchard.ts`. Az otthon képernyőn 4 csempe, két oszlopban.
   - Ellenőrizve: unit tesztek; Playwright a prod buildön: mind az 5 szint végigjátszva, a Kukucs újra végigjátszva, konzolhiba nem volt. Egy hibátlan kör szimulálva kb. 90–100 s.
   - iPaden figyelni: a gyümölcs megfogása és mérete, a szabálycsere érthetősége, a fa célterülete a 2 évesnek, a kör hossza.
11. **Útvonal: új pályák** – *kész (2026-12-22), az iPad-teszt hiányzik*
   - A fejlesztő kérésére: 2 helyett már az 1. szinten 7 forma, összesen 24; körönként véletlen válogatás. A súgás a katica helyétől indul, a záró család a képernyőn belül marad.
   - Ellenőrizve: unit teszt minden formára (sarokvágó ujj, a legkeskenyebb úton); Playwright: szintenként egy-egy kör.
   - iPaden figyelni: érthető-e a kereszteződés (hurok, nyolcas), nem túl hosszú-e a kígyó és a füzér, elég könnyű-e az 1. szinten a lépcsőfok és a hullám.

### Következő lépések
- **iPad-teszt** (az 1–6. lépés listái együtt): hang, két kéz egyszerre, Szobor-tempó a 4 évesnek, a bokor mérete és a söprés a 2 évesnek, az új látvány olvashatósága, a záró jelenetek hossza, háttérbe tétel és visszatérés, a nap tempója.
- Hangolás a valódi játék alapján: `STATUE_LEVELS`, `PATH_LEVELS`, `HARVEST_LEVELS`, `LANE_MS`, `COOP_EXTRA_VISIBLE_MS`, `HINT_AFTER_MS`.
- 3. fázis: Kapunyitó (a katicavezetésre épül). A `LaneCoop` ehhez várhatóan nem illik, lásd `architecture.md`.

## Javasolt skillek a következő sessionhöz
- `tdd` – az állapotgéphez, a generátorhoz és a domain-szolgáltatásokhoz.
- `codebase-design` – a modulhatárokhoz (`GameModule`, `CoopSession`).
- `grill-me` – ha egy nyitott kérdést tisztázni kell a fejlesztővel.
- `code-review` – egy-egy lépés lezárásakor.
- `frontend-design` – a játékok vizuális irányához.

## Források
- WHO 2019 – képernyőidő 2–4 évesen ≤ 1 óra/nap.
- Kutatások szerint a túlzott érintőképernyő-használat ronthatja a finommotorikát. A rajzolás ujjal viszont segítheti a betűtanulást. Emiatt rövidek a körök, és a hangsúly a gátláson és az útvonalkövetésen van.
- Joint Media Engagement: a lassú tempó, a külön szerepek és a közös testhelyzet segítik a közös játékot (Microsoft Research, Joan Ganz Cooney Center).
- WebKit: a kezdőképernyős web app külön tárolót kap, és nem vonatkozik rá a 7 napos törlés.

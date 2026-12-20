# Játékkert – projekt szabályok

Saját fejlesztésű, offline-képes webes játékgyűjtemény (PWA) két kisgyereknek: egy 4 éves fiúnak és egy 2 éves lánynak. A cél a figyelem, a gátlás (inhibíció), a munkamemória és a finommotorika fejlesztése rövid, kooperatív játékokkal. Csak családi használatra készül, iPaden fut, a GitHub Pages szolgálja ki.

Mielőtt bármit építesz, olvasd el:
- `docs/handoff.md` – az eddigi döntések és a következő teendők
- `docs/design.md` – a játékok, a szintek, a közös világ
- `docs/architecture.md` – a rétegek, az interfészek, az adatmodell, a deploy

## Stack
- Angular (legfrissebb stabil, jelenleg 22), standalone komponensek, signals, **zoneless** change detection (nincs zone.js), `OnPush`. NgRx nincs, a frontend maradjon egyszerű.
- PixiJS a játékok rajzolásához. Zoneless módban a Pixi tickere nem indít change detectiont. A játékállapotból csak eseményen át lesz signal, képkockánként nem.
- Dexie.js (IndexedDB) a perzisztenciához. Nincs backend.
- Angular service worker (`@angular/pwa`, `ngsw`).
- TypeScript strict mód.
- Tesztek: Vitest (`ng test`, az Angular beépített unit-test buildere) a domain-logikára (állapotgépek, nehézség, jutalmak). A Pixi-rendering nincs unit-tesztelve.
- Hang: nincs beszéd és nincs narráció. Csak rövid, puha, Web Audióval szintetizált effekthangok szólnak (`SoundService`, a minta az `auto-versenyzo` repó `AudioService`-e). Nincsenek hangfájlok.
- Grafika: kódban rajzolt vektoros formák (Pixi `Graphics`). Nincs külső asset.

## Architektúra elvek
- Rétegezett felépítés: shell (Angular) → játékmodulok (Pixi) → domain-szolgáltatások → repository (Dexie).
- Minden játék egy `GameModule`-implementáció. A modul nem tud a világról, a jutalmakról és a perzisztenciáról: csak eseményeket ad le, és a végén visszaad egy `SessionResult`-ot.
- A jutalmazás szabályai a `RewardService`-ben vannak, egy helyen.
- A világállapotot kizárólag a `WorldService` írja.
- A perzisztencia a `SessionRepository` és a `WorldRepository` interfész mögött van, a v1 implementáció IndexedDB.
- Időmérés `performance.now()`-val. Bemenet Pointer Eventsszel, `touch-action: none`.

## Gyerekbarát szabályok (kötelező)
- Nincs vesztes állapot, nincs hibahang, nincs piros „rossz” jelzés.
- Nincs streak, ranglista, véletlen jutalom, visszaszámláló.
- Egy kör 1,5–2 perc, egy alkalom legfeljebb ~10 perc. Az időt lemenő nap jelzi, nem szám.
- A célpontok legalább ~60 pt-osak, a 2 évesnél nagyobbak.
- Nincs olvasást igénylő UI a gyerekeknek: kép, animáció és effekthang. Az utasítást a látvány adja (mutató kéz, mozgó figura), nem a szöveg vagy a beszéd.
- A szülői felület kapu mögött van (hosszú nyomás vagy egyszerű számolás).

## Adatvédelem
- A gyerekadat nem hagyja el az eszközt. Nincs analitika, nincs külső hívás, nincs fiók.
- Nem tárolunk fotót, videót vagy hangot a gyerekekről. Ilyet assetként se commitolj.
- A profil álnév vagy avatar.

## PWA és GitHub Pages
- A repó publikus, a Pages a `https://<user>.github.io/<repo>/` címen szolgál ki.
- `--base-href /<repo>/` (`/jatekkert/`). A manifest `start_url` és `scope` értéke relatív (`./`), ez a base-hez oldódik fel, így devben és preview-n is működik.
- SPA fallback: a buildben `index.html` másolása `404.html` néven.
- Az IndexedDB neve és minden localStorage-kulcs prefixet kap (`jatekkert-`), mert az origin közös a felhasználó többi Pages-projektjével.
- Indításkor ellenőrizzük a standalone módot. Safari-tabban egy „Tedd a kezdőképernyőre” képernyő jelenik meg.
- `navigator.storage.persist()` kérés, valamint JSON export és import (`schemaVersion` mezővel).

## Dev és prod workflow
- Dev: `docker compose up` → `ng serve --host 0.0.0.0 --poll 1000` bind mounttal, `node:22.23-alpine` image-ből, a `node_modules` named volume-ban. Az `npm ci` csak lockfile-változáskor fut. Docker nélkül: Node 22 (`.nvmrc`), `npm start`. A kamerához és a service workerhez HTTPS kell, ezért a valódi iPad-teszt a Pages preview-n vagy egy `preview` branch deployján történik.
- Prod: GitHub Actions → `npm test` → `ng build` → `actions/upload-pages-artifact` → `actions/deploy-pages`. PR-en csak a build és a teszt fut. Prodban nincs konténer.

## Munkamód
- Kis, átnézhető commitok, mindegyiknek egy célja van.
- A domain-logika (állapotgép, nehézség, jutalmak) tesztekkel együtt készül.
- Ha egy döntés eltér a `docs/` tartalmától, frissítsd a dokumentumot is.
- Ne adj hozzá függőséget, ha a platform vagy egy meglévő függőség megoldja.

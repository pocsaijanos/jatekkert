# Játékkert – játéktervezés

## Célcsoport
- **Báty, 4 éves:** Go/No-Go (gátlás), munkamemória, kognitív rugalmasság, finommotorika (vonalkövetés, húzás).
- **Húg, 2 éves:** ok–okozat, koppintás nagy célra, később söprés és húzás. Gátlást nem kérünk tőle, mert ebben a korban még frusztráló.
- A két gyerek egymás mellett ül, fekvő iPad előtt: a bal oldal a húgé, a jobb a bátyé.

## Képernyőidő
- A WHO szerint 2–4 évesen legfeljebb 1 óra képernyőidő naponta, ennél kevesebb a jobb.
- Egy alkalom legfeljebb ~10 perc: 2–4 kör.
- Az alkalom idejét a lemenő nap mutatja az otthon képernyőn (szám nélkül). Alapból 10 perc, a szülői felületen 5/10/15/20 percre állítható. Csak az előtérben töltött idő számít.
- Ha lement a nap, a futó kör végigmegy, de újat nem lehet kezdeni: az otthon képernyőn csak egy alvó maci marad.
- A 2 évesnél felnőtt jelenléte javasolt. Az első alkalmaknál a szülő szóban magyarázza el a játékot, az app nem beszél.

## Játékok és ütemezés
| Játék | Kik | Fázis | Motor |
|---|---|---|---|
| Szobor | báty egyedül | 1 (MVP) | Go/No-Go |
| Kukucs-Etetés | közös | 1 (MVP) | Go/No-Go + CoopSession |
| Útvonal | báty egyedül | 2 | Gesztus/útvonal |
| Almaszüret | közös | 2 | Gesztus + CoopSession |
| Kapunyitó | közös | 3 (backlog) | Gesztus + CoopSession |
| Kamerás mozgásjátékok | – | 3 (backlog) | MediaPipe Pose (on-device) |

---

## 1. Szobor (Go/No-Go)
**Cél:** impulzuskontroll, tartós figyelem, kognitív rugalmasság.
**Feladat:** az éhes nyuszit meg kell etetni (koppintás), az alvó macit nem szabad felébreszteni.

### Ingerek
- **Go:** éhes nyuszi (nyitott szem, kalimpáló fül). Koppintásra répát kap.
- **No-go:** alvó maci (csukott szem, „zzz”).
- **Zavaró inger (3. szinttől):** átrepülő pillangó. Rá sem szabad koppintani.
- Egyszerre egy állat látszik, 3–5 bokor közül véletlenszerűen bukkan elő.
- Az ingerek sziluettben is különbözzenek, ne csak színben.

### Egy kör
1. Bemutató: első alkalommal vagy hosszabb szünet után. Vizuális demó: egy mutató kéz megeteti a nyuszit, a macit pedig kikerüli. Utána 4 gyakorló próba következik, amelyek nem számítanak.
2. 20 próba.
3. Záró jelenet: a nyuszi, a süni és a maci együtt táncol.

Egy próba: szünet (ISI) → előbukkanás (200 ms) → látható ablak → eltűnés (200 ms).

### Szintek (kiinduló értékek, hangolandók)
| Szint | Go-arány | Látható | ISI | Újdonság |
|---|---|---|---|---|
| 1 | 80% | 2500 ms | 1500 ms | – |
| 2 | 75% | 2000 ms | 1200 ms | – |
| 3 | 75% | 1700 ms | 1000 ms | pillangó (10%) |
| 4 | 70% | 1500 ms | 1000 ms | max. 2 no-go egymás után |
| 5 | 75% | 1700 ms | 1200 ms | szabálycsere félidőben |

- Sorrend: az első 3 próba mindig go. Legfeljebb 2 no-go jöhet egymás után.
- Az ISI kap ±200 ms jittert, hogy ne lehessen ritmusra koppintani.
- **Szabálycsere (az MVP része):** félidőben szünet és `ruleSwitch` hang. Animációval látszik, hogy a maci felébred és éhes lesz, a nyuszi pedig elalszik. A látvány megfordul, a mutató kéz egyszer bemutatja az új szabályt. Utána 2 gyakorló próba, majd folytatás `ruleSet: 'B'`-vel.

### Adaptív nehézség
- `accuracy = (goHits + noGoWithheld) / totalTrials`
- Feljebb lépés: `accuracy ≥ 0.85` és `falseAlarmRate ≤ 0.2`, két egymást követő körben.
- Visszalépés: `accuracy < 0.6`, már egy kör után.
- Kezdés: új alkalom (30 percnél hosszabb szünet) elején az elért szintnél eggyel lejjebb, alkalmon belül az elért szinten.
- Játékonként egy közös szint van az eszközön.

### Visszajelzés
| Esemény | Reakció |
|---|---|
| Go-ra koppint | A nyuszi rágcsál és ugrik, hang és csillám |
| No-go-t békén hagyja | A maci álmában mosolyog, halk dúdolás |
| No-go-ra koppint | A maci nyújtózik és visszaalszik. Nincs hibahang |
| Go-t kihagyja | A nyuszi visszabújik. Nincs büntetés |
| Üres bokorra koppint | Semmi, csak naplózzuk |

### Mérés
Próbánként: `stimulus`, `ruleSet`, `shownAt`, `response`, `rtMs`. A reakcióidő az előbukkanási animáció végétől számít. A korai koppintás anticipációként kerül a naplóba, nem találatként.

Körönként: `goHitRate`, `falseAlarmRate`, `distractorTapRate`, `medianRtMs`, `postSwitchAccuracy`, `levelUp`, `completed`.

### Szélső esetek
- Egy próbára csak az első koppintás számít (multi-touch, tenyér).
- `visibilitychange` esetén szünet, visszatéréskor a figura integet, és egy nagy „lejátszás” ikon jelenik meg.
- Ha 3 egymást követő go-próbára sincs reakció: szünet, a figura integet, és felhangzik egy halk `peek` hang. Ez nem számít hibának.
- Hang: a „Kezdjük!” gomb (ikon) oldja fel az `AudioContext`-et.

---

## 2. Kukucs-Etetés (közös, MVP)
**Húg (bal oldal):** koppint egy nagy bokorra, előbújik egy állat a `peek` hanggal (rövid, állatonként eltérő dallam). Az állat átsétál a középső sávon a báty oldalára.
**Báty (jobb oldal):** a Szobor szabályai szerint dönt: az éhes állatot megeteti, az alvót békén hagyja.

- A húg oldala mindig ok–okozat. A felfedés mozdulata fejlődhet: koppintás → söprés (`GestureProgression`).
- A báty oldala a Szobor motorja a saját szintjén. Reakcióidő: az állat megérkezésétől.
- **Segítés:** ha a húg 5 másodpercig nem koppint, a bokor megmozdul. A báty rámutathat. A báty hibájára a maci vicces nyújtózással reagál.
- **Záró jelenet:** az állatok mindkét oldalon egyszerre táncolnak (közös `reward` dallam).

---

## 3. Útvonal (báty egyedül, 2. fázis)
**Cél:** szem–kéz koordináció, írás-előkészítés.
**Feladat:** ujjal haza kell vezetni a katicát az ösvényen.

- Ha az ujj lecsúszik az útról, a katica megáll, és onnan lehet folytatni.
- Egy kör 5 útvonal: egy könnyű bemelegítő, majd 4 különböző forma a szint készletéből, véletlen sorrendben. A formák egy része fejjel lefelé is jöhet, ezért két kör ritkán egyforma.
- **Mérés:** eltérés a középvonaltól, megállások száma, idő, irány.
- **Megvalósítva (2026-12-21):** a katicát a közelében leérintve lehet megfogni, utána az ujjat követi a középvonalon. Ha az ujj a fél útszélesség 1,5-szeresénél messzebb kerül, a katica megáll (hibajelzés nélkül, csak megtorpan), és újra meg kell fogni; a megtett út megmarad. Felül 5 levél mutatja a haladást (szám nélkül). Hazaérkezéskor `arrive` hang, a katica besétál a házba.
- **Szintek** (`PATH_LEVELS`, hangolandók):

| Szint | Út | Bemelegítő | Készlet |
|---|---|---|---|
| 1 | 130 pt | egyenes, lefelé | lejtő, domb, fekvő S, lépcsőfok, hullám |
| 2 | 115 pt | lejtő, domb, fekvő S | hullám, cikcakk, lépcső, füzér, hegyek, visszaforduló |
| 3 | 100 pt | hullám, lépcsőfok, hegyek | cikcakk, füzér, visszaforduló, kör, horog, S betű, négyzet |
| 4 | 90 pt | lépcső, visszaforduló, horog | kör, S betű, háromszög, felhő, szív, kígyó |
| 5 | 80 pt | lépcső, kör, S betű | szív, kígyó, spirál, hurok, dupla hurok, nyolcas |

- A sorrend íve: vonal és ív → irányváltások → zárt formák → kereszteződés. Ez az írás-előkészítés mozdulatait követi, de a 4 évesre szabott besorolás becslés, iPaden kell igazolni.
- Bal–jobb tükrözés nincs, mert megfordítaná az írásirányt. Elvetve: csillag (a csúcsok összefolynak), teljesen zárt formák (a ház a katicára kerülne), olyan betűk, ahol ugyanazon a vonalon kell visszamenni.
- **Adaptív nehézség:** feljebb két egymást követő jó kör után (átlagos eltérés ≤ 0,5 és ≤ 3 megállás), lejjebb egy gyenge kör után (eltérés > 0,9 vagy ≥ 10 megállás); a kezdés ugyanaz, mint a Szobornál.
- **Záró jelenet:** előjön a házból a katica családja, és együtt táncolnak.

## 4. Almaszüret (közös, 2. fázis)
**Húg:** koppint a fára (később söpréssel rázza), és lehullik egy gyümölcs.
**Báty:** a gyümölcsöt kosárba húzza. Szintek: 2 kosár szín szerint → 3 kosár → forma szerint → szabálycsere a kör közben.

- **Szintek** (`HARVEST_LEVELS`, hangolandók), körönként 12 gyümölcs:

| Szint | Kosár | Szabály | Megtévesztés |
|---|---|---|---|
| 1 | 2 | szín | nincs: a szín és a forma együtt jár |
| 2 | 3 | szín | nincs |
| 3 | 2 | forma | a szín független |
| 4 | 3 | forma | a szín független |
| 5 | 2 | szín, félidőtől forma | mindkettő független |

- **Címke a kosáron:** színnél festékfolt, formánál fehér sziluett. Minden színhez minta is tartozik (sima, pöttyös, csíkos), így a szín nem egyedüli jelölés.
- **Elengedés:** a kosár egész oszlopa számít, mert a válogatás a feladat, nem a célzás.
- **Segítés:** ha a húg 5 másodpercig nem rázza a fát, a fa és a következő gyümölcs megmozdul. A bátynak a kéz megmutatja a húzást: az első körben, szabálycsere után, 7 s tétlenségnél és a második rossz kosár után.
- Rossz kosár esetén a gyümölcs visszagurul, nincs hibahang.
- **Szabálycsere:** a kosarak kiürülnek, a címkéjük megfordul, `ruleSwitch` hang.
- **Haladás:** a kör összes gyümölcse a fán lóg, a fa lassan kiürül. Szám nincs.
- **Adaptív nehézség:** feljebb két egymást követő körben ≥ 80% elsőre jó kosárral, lejjebb 60% alatt. A tempó nem számít. A húg mozdulata (koppintás → söprés) közös a Kukuccsal.
- **Záró jelenet:** a teli kosarat az állatok együtt eszik meg.

## 5. Kapunyitó (közös, backlog)
A húg nyomva tartja a kaput (egy nagy gomb), a báty közben átvezeti a katicát. Elengedés után a kapu még 1,5 másodpercig nyitva marad.

---

## Motiváció
- **Azonnali visszajelzés:** az állat reagál, a siker a karakteren látszik.
- **Záró jelenet a játékban:** a kör végén a játék saját szereplői ünnepelnek 5 másodpercig, aztán az app hazavisz. Nincs gyűjtés, nincs mentett jutalom. A jelenet minden végigjátszott kör után ugyanaz, a teljesítménytől nem függ.
- **Szülői felület:** pontszám helyett játékonként egy mondat, amivel dicsérni lehet. A valódi jutalom a szülő figyelme.
- **Tilos:** streak, véletlen jutalom, időnyomás, ranglista, „még egy kör” csábítás.
- Profil, avatar és névválasztás nincs: a gyerek azonnal játékot választ.

## Látvány: papírkivágás
- Egyszínű papírrétegek egymáson, puha vetett árnyékkal. Sötét, esti táj, világos figurák: a kontrasztot a világosság adja, nem vastag körvonal.
- WCAG 2.1 AA: a figurák legalább 3:1-re elválnak minden háttérrétegtől, a szöveg legalább 4,5:1. Ezt teszt ellenőrzi.
- A katica piros, sötét háttéren ez kevés lenne, ezért világos papírszegélyt kap.
- Jelentést soha nem csak szín hordoz: az éhes és az alvó állat szeme, szája és a „zzz” is más; a kész útvonal pöttye levéllé nő.

## Hang
- Nincs beszéd és nincs narráció. Az utasítást a látvány adja, a magyarázatot az elején a szülő.
- Rövid, puha, szintetizált effekthangok szólnak (`SoundService`, lásd `docs/architecture.md`). Hibahang nincs.
- A szülői felületen ki lehet kapcsolni a hangot.

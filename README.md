# Játékkert

Offline is működő webes játékgyűjtemény (PWA) két kisgyereknek, iPadre. Angular shell, PixiJS-játékok, IndexedDB, nincs backend.
Élő változat: https://pocsaijanos.github.io/jatekkert/

Mielőtt fejlesztesz, olvasd el: [`CLAUDE.md`](CLAUDE.md), [`docs/handoff.md`](docs/handoff.md), [`docs/design.md`](docs/design.md), [`docs/architecture.md`](docs/architecture.md).

## Fejlesztés

### Dockerrel (ajánlott, rögzített Node)
```bash
docker compose up            # http://localhost:4200
docker compose run --rm web npm test
```
A `node_modules` named volume-ban van. Függőségváltozás után: `docker compose run --rm web npm ci`.

### Docker nélkül (Node 22)
```bash
npm ci
npm start                    # ng serve
npm test                     # Vitest, egyszer fut le
npm run build:pages          # prod build /jatekkert/ base-href-fel, 404.html fallbackkel
```

## Deploy
Push a `main` ágra → GitHub Actions (`.github/workflows/deploy.yml`) → GitHub Pages.
Egyszeri beállítás: a repó **Settings › Pages** oldalán a *Source* legyen **GitHub Actions**.

A service worker és a kezdőképernyős telepítés csak HTTPS-en működik, ezért a valódi iPad-teszt a Pages-deployon történik.
iPad: Safari → Megosztás → *Főképernyőhöz adás*, majd az ikonról indítsd.

## Ikonok
`npm run icons` – kódból generálja a `public/icons/*` fájlokat (Playwright + Chromium kell hozzá). A kimenet commitolva van.

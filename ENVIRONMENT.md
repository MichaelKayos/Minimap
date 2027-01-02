---
version: 1
name: Minimap
docs:
  product: PRODUCT.md
  glossary: GLOSSARY.md
  decisions: docs/adr
  design: DESIGN.md
  architecture: docs/architecture.md
backlog: .scratch
setup:
  - npm install
  - npx playwright install chromium webkit
---

# Umgebung von Minimap

Minimap ist eine Desktop-App für die Produktentwicklung mit Coding-Agenten mehrerer Anbieter; dieses Repository ist zugleich ihr eigenes Projekt. Diese Datei beschreibt und konfiguriert die Umgebung ([ADR 0038](docs/adr/0038-environment-md-beschreibt-und-konfiguriert-die-umgebung.md)). Minimap zeigt und bearbeitet die Felder unter Einstellungen › Ordner.

## Einrichten

- Node.js 24 oder 26 (`.nvmrc`), dann die Befehle unter `setup` der Reihe nach. Die Browser von Playwright braucht nur der Rauchtest im Browser (`npm run test:web`).
- Starten: `npm run dev`. Prüfen beim Arbeiten: `npm run check:fast`; mehr unter „Commands“ in [AGENTS.md](AGENTS.md).

## Wo was liegt

- Produkt, Begriffe, Gestaltung: [PRODUCT.md](PRODUCT.md), [GLOSSARY.md](GLOSSARY.md), [DESIGN.md](DESIGN.md).
- Aufbau des Codes und Rezepte: [docs/architecture.md](docs/architecture.md), [docs/howto/](docs/howto/).
- Entscheidungen: [docs/adr/](docs/adr/).
- Backlog: Tickets als Markdown unter `.scratch/<bereich>/issues/`, Ablauf in [docs/agents/issue-tracker.md](docs/agents/issue-tracker.md).
- Werkzeuge des Projekts: Skills unter `.claude/skills/`, Spalten des Boards in `.minimap/workflow.json`, Agenten und Vorlagen unter `.minimap/agents/` und `.minimap/templates/`.

## Erzeugte Dateien

Git lässt diese Ordner aus. Jeder Worktree hat seine eigenen.

| Ort | Was | Erzeugt von |
| --- | --- | --- |
| `out/` | gebaute App | `npm run build`, `npm run dev` |
| `out-e2e/`, `out-e2e-real/`, `out-e2e-impact/` | Bauten für die E2E-Tests | `npm run build:e2e`, `scripts/measure/e2e-impact.mjs` |
| `dist/` | nur Pakete der App | `npm run build:win`, `build:mac`, `build:linux` |
| `artifacts/e2e/` | Protokolle, Bilder und Traces je E2E-Lauf; die letzten 10 bleiben | `npm run test:e2e` |
| `artifacts/web/` | Traces des Rauchtests im Browser | `npm run test:web` |
| `artifacts/ci/` | geholte Artefakte der CI | `npm run ci:fehler`, `npm run e2e:zeiten` |
| `artifacts/code-doku/`, `artifacts/metriken/` | Code-Dokumentation, Metriken | `npm run code-doku`, `npm run metriken` |
| `artifacts/lagebild/` | Lagebild als HTML-Seite | `npm run lagebild -- --html` |
| `artifacts/dashboard/` | Dashboard des Teams als HTML-Seite | Skill `session-channel`, `dashboard.mjs` |
| `artifacts/inbox/`, `artifacts/cli/` | Programme neben der App | `npm run build:inbox`, `npm run build:cli` |
| `artifacts/phone-ui/` | Vorlagen von Nuxt UI für die Handyseite | Bau der Handyseite, `npm test` |
| `artifacts/logs/` | umgeleitete Ausgaben von Befehlen, Messungen des Servers | von Hand und von Agenten, `npm run server:debug` |
| `artifacts/tmp/` | Zwischenergebnisse, Bilder, Hilfsskripte | von Hand und von Agenten |
| `coverage/`, `.vitest/` | Coverage und Berichte der Teile | `npm test`, `npm run test:shard` |
| `reports/`, `.stryker-tmp/` | Mutationstests | `npm run test:mutation` |
| `.tsbuildinfo/`, `.fallow/` | Zwischenspeicher | `npm run typecheck`, `npm run quality` |
| `build/licenses/` | Lizenztexte für das Paket | `scripts/package/licenses.mjs` |

`npm run clean` zeigt Größe und Alter; `npm run clean -- --apply` löscht alte Läufe, Protokolle und Zwischenergebnisse unter `artifacts/`.

## Konventionen

Bezeichner englisch; Kommentare, Tests, Doku und Tickets deutsch; Texte der Oberfläche nur aus dem Katalog `src/shared/i18n/`. Alles Weitere steht in [AGENTS.md](AGENTS.md).

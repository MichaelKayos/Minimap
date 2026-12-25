# 69: Layout des Systemkontexts als Clickdummy

**What to build:** Ein Clickdummy zeigt das neue Layout des Systemkontexts als Bild und in der Zeichnung der App, mit dem Modell von Minimap und mit vielen Nachbarn.

**Type:** prototype

**Status:** resolved

Plan: [Diagramme ohne laufende App](../specs/diagramme-ohne-app.md)

## Abnahmekriterien

- [x] Mit einem, sieben und 18 Nachbarn läuft keine Linie durch einen Kasten oder eine Beschriftung, und kein Text verlässt seinen Kasten.
  - Beleg: test · tests/unit/shared/diagrams/context-scene.test.ts in der CI bestanden · 7781cb225
- [x] Das Bild hat Titel, Stand und Legende und steht ohne App für sich.
  - Beleg: befehl · `diagrams.mjs story docs/diagramme/minimap.diagrams.json` in einem Ordner ohne `node_modules`, Bilder angesehen · 7781cb225
- [x] Der Nutzer hat das Layout angenommen.
  - Beleg: manuell · Nutzer hat im Chat zugestimmt

## Comments

- 2026-12-23: [Clickdummy](../prototype/systemkontext/README.md) gebaut.
- 2026-12-23: Geometrie im Browser gemessen (Chromium, Windows, alle Randfälle und Lastdaten): keine Linie durch Kasten oder Beschriftung, kein Text außerhalb seines Kastens. `vue-tsc` für `tsconfig.web.json` ist grün. Verbindungen der Nachbarn untereinander können einander kreuzen (`#bild&untereinander`). `npm run check` lief nicht, darum sind die Kriterien offen.
- 2026-12-23: `CI grün` auf 7781cb225 ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51431547614)). Er deckt Linux ab; macOS, Windows und das Paket liefen noch nicht.
- 2026-12-23: Der Nutzer hat das Layout angenommen.

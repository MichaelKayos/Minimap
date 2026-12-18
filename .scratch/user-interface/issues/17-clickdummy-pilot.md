---
stage: verify
---

# 17: Clickdummy-Werkbank: Pilot mit einem bestehenden Clickdummy

**Früher:** `technik/252`

**What to build:** Ein kleiner bestehender HTML-Clickdummy wird mit der Werkbank als Vue nachgebaut, Vorschlag `.scratch/hotkeys-anzeigen/prototype/uebersicht/`. So zeigt sich, ob die Werkbank für echte Entwürfe reicht.

Plan: [Clickdummy-Werkbank](../specs/clickdummy-werkbank.md). Entscheidungen 7, 9.

**Type:** task

**Blocked by:** 15, 16

**Status:** needs-triage

## Abnahmekriterien

- [x] Der Nachbau nutzt echte Komponenten, wo es sie gibt. Neues entsteht als `.vue` im Ordner und kopiert kein CSS der App.
- [x] Screenshots bei 1280, 1030 und 700 px von alter und neuer Fassung liegen nebeneinander im README. Abweichungen zur App sind benannt, und die neue Fassung zeigt keine.
- [x] Die alte HTML-Fassung bleibt liegen. Das README nennt beide und die Hash-Links.
- [x] Die CI aus user-interface/16 baut den Pilot statt des Beispiels.
- [x] Was der Werkbank fehlte, ist behoben oder als Ticket angelegt.

## Comments

2026-12-17 (Orchestrator): Gebaut in Welle 3 (55ff5da54, 3917f8311, 6af6ec93d, 2b873f0a2, bdea8e2dd, 12491ed83), Prüfung am Ende. Der Pilot hängt das echte `App.vue` mit `KeyOverviewDialog.vue` ein, ohne Zeile Stil im Ordner. Die Werkbank kann nun System und Sprache über den Hash (`host=`, `lang=`) wählen und zeigt einen Hinweis im Panel; das Panel bleibt über modalen Dialogen bedienbar. `tsconfig.web.json` prüft `.scratch/*/prototype/**` mit; CI, `flakes.yml` und `test:web` bauen den Pilot, `ci-umfang.mjs` zählt Prototyp-Code als Code. clickdummy-static 10/10, Projekt `clickdummy` 44/44. Statischer Build etwa 26 MB, 5 s, 1,9 GB. Vorschläge des Schreibers als user-interface/19–21.

2026-12-17 (Orchestrator, Abschluss): CI von PR #103 auf dem Stand nach dem neuen Schnitt der Bereiche ganz grün: Schnellprüfung, ESLint, Unit-Tests mit Coverage, Build mit Budget und fallow (das ist `npm run check`), Node 26, Plattform macOS und Windows, E2E Linux (drei Teile, weitere Stufen, Paket). Lokal: Typprüfung, Format, Skript- und Werkbank-Tests (965), Lint-Test der Grenze, `quality:change` ohne Befund, `clickdummy-static.web.mjs` in Chromium und WebKit 10/10. Kriterien abgehakt, in die Prüfspalte. Von Hand prüfen: `npm run clickdummy -- hotkeys-anzeigen/uebersicht` im Browser durchklicken, Panel „Prototyp“ und Hash-Links aus dem README des Pilots; schmale Fenster (siehe user-interface/19).

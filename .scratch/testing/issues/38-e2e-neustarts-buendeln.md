---
stage: verify
---

# 38: Neustarts in der E2E bündeln

**Früher:** `technik/201`

**What to build:** Fälle, die etwas über einen Neustart der App prüfen, teilen sich wenige Neustarts, statt je Fall neu zu starten.

**Type:** task

**Status:** ready-for-agent

## Kontext

Mindestens acht Dateien rufen `restartApp` (07, 09, 22, 22b, 24, 31, 32, 45), dazu prüfen 14d und 41 etwas nach einem Neustart. Drei der sieben langsamsten Fälle sind Neustartfälle. Siehe [e2e-messung.md](../research/e2e-messung.md).

## Abnahmekriterien

- [x] Die Neustartfälle sind gesichtet; wo es die Aussage nicht verwischt, prüft ein Neustart mehrere gemerkte Zustände.
- [x] Kein Fall verliert eine Prüfung.
- [x] Laufzeit der betroffenen Dateien vorher und nachher gemessen.

## Comments

- 2026-12-14: Alle zehn Dateien gesichtet. Gebündelt wurde nur in 22 und 22b, sonst prüft jede Datei mit einem Neustart genau einen gemerkten Zustand oder startet eine tote App neu.
  - **22-session-baum** (Neustarts 1 bedingt + 1 → 0, Ausweg bleibt). Der `beforeAll` holt die Startseite jetzt über Datei → Startseite und schließt die übrigen Fenster (lokale Hilfe `onlyStartPage`). Nur wenn das scheitert, startet er wie bisher neu (30). Im Lauf nach 14d griff der bedingte Neustart vorher immer, weil 14d das Umgebungsfenster offen lässt. Fall 1 heißt jetzt „wechselt per Klick, Menü und Tastatur zwischen Explorer und Sessions“. Vorher prüfte er Seitenleiste und Explorer gewählt, Klick auf Sessions, Strg+Umschalt+E samt Fokus, Strg+Umschalt+S samt Fokus, Pfeil runter und hoch, nach dem Neustart Reiter „Sessions“ und Baum sichtbar sowie das Zurückstellen auf den Explorer. Nachher prüft er dasselbe ohne den Neustart. Reiter und Baum nach dem Neustart prüft jetzt 22b, das Zurückstellen bleibt.
  - **22b-session-baum-menue** (Neustarts 2 → 1). Der `beforeAll`-Neustart ist durch dieselbe Hilfe ersetzt, der Neustart bleibt Ausweg. Der Breitenfall heißt jetzt „ändert die Breite der Seitenleiste mit Maus und Tastatur; Breite und Reiter „Sessions“ bleiben über einen Neustart“. Vorher prüfte er: Breite 252, Ziehen auf 332, `settings.json` 332, nach dem Neustart 332, Pfeil rechts 348 (`aria-valuenow` und Breite), Enter 252, `settings.json` 252. Nachher wählt er vorher „Sessions“ und prüft dasselbe. Nach dem einen Neustart kommen je ein `test.step` für Reiter „Sessions“ samt Baum und für die Breite 332 dazu, danach das Zurückstellen auf den Explorer.
  - **Gesichtet, unverändert:**
    - 07: Ein Neustart nur, wenn der Trace-Export unvollständig blieb; danach Startseite.
    - 09: Ein Neustart am Anfang, den der vollständige Chromium-Export braucht. Geprüft werden Sitzungszahl, Ereignisse, Stichproben, `sessions:list` und das Chromium-Format.
    - 14d: Ein Neustart, nach dem Raster, Knopf, Kacheln, zwei Felder, aktives Feld und Notiz geprüft werden.
    - 24: Ein Neustart nach dem absichtlichen Absturz. Die App ist tot, der Neustart ist nötig. Geprüft werden Bericht `.dmp` und Ordner.
    - 31: Ein Neustart, nach dem Ansichtsname, drei Felder, fehlendes Terminal, Editor und keine Shells geprüft werden.
    - 32: Ein Neustart, nach dem die zuletzt verwendeten Dateien geprüft werden.
    - 41: Ein Neustart, nach dem Profile, ID und Bearbeiten geprüft werden.
    - 45: `afterCrash` mit den Zustellungen.
    - Gegenstand der Prüfungen ist jeweils dieser eine Zustand. Ein Zusammenlegen über Dateigrenzen hinweg würde Themen vermischen.
  - **Kein Fall verliert eine Prüfung.**
  - **Zeiten** aus `node scripts/measure/e2e-timings.mjs`, Summe der Fälle je Datei ohne `beforeAll`, vorher → nachher. Gemessen unter Last anderer Agenten, die Schwankung ist groß:
    - 07: 47,8 → 39,9 s
    - 09: 31,4 → 29,0 s
    - 14d: 27,2 → 23,1 s
    - 22: 25,8 → 13,1 s
    - 22b: 23,0 → 25,9 s (der Breitenfall trägt jetzt den Neustart aus 22: 13,6 → 17,1 s, Fall 1 von 22: 14,5 s → unter 1 s)
    - 24: 10,7 → 9,8 s
    - 31: 49,3 → 38,6 s
    - 32: 26,3 → 19,0 s
    - 41: 21,5 → 17,5 s
    - 45: 47,6 → 32,8 s
    - Summe: 310,7 → 248,8 s; Wandzeit des Laufs 6,1 → 4,7 min.
    - Belastbar ist nur 22 + 22b: 48,8 → 39,0 s in den Fällen, dazu die zwei gesparten Neustarts der `beforeAll`, die in diesen Zahlen nicht stehen. Der Rest ist Lastschwankung.
  - **Befehle:**
    - `MINIMAP_E2E_FOCUS_EMULATION=1 node tests/e2e/run.mjs --files=<die zehn Dateien>`: vorher 44 passed (Protokolle `artifacts/e2e/run-lXqaaM`), nachher 44 passed (`artifacts/e2e/run-HH9unv`).
    - Einzeln 22b: 7 passed. 14d, 22 und 22b zusammen: 16 passed, ohne Ausweg über den Neustart.
    - `npx tsc --noEmit -p tests/e2e/tsconfig.e2e.json` grün.
    - `npx eslint` auf 22 und 22b grün.
    - `npm run check:fast` grün: Typecheck, oxlint, 6 Dateien mit 75 Tests.
    - `npx oxfmt` auf beide Dateien angewendet.
    - `npm run check` lief auf Anweisung nicht, ebenso wenig `quality:change`.

**2026-12-14, Prüfung (Orchestrator):** `npm run check` grün (873 Testdateien, 9631 Tests bestanden, 36 übersprungen), `npm run quality:change` ohne neuen Befund (Commit 3fb219f3f).

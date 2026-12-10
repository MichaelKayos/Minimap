---
stage: verify
---

# 56: „Daneben“ bietet „Neue Session“ und „Neues Terminal“

**What to build:** Das Fenster „Session daneben öffnen“ (Knopf „Daneben“ in der Kopfzeile eines Feldes, `SessionPicker.vue`) zeigt vor den Sessions immer zwei Karten „Neue Session“ und „Neues Terminal“. Wer eine davon wählt und dann eine Seite (Links, Rechts, Oben, Unten), startet eine neue Session bzw. öffnet eine neue Shell in einem neuen Feld an dieser Seite des Feldes, von dem aus „Daneben“ geöffnet wurde.

**Type:** task

**Blocked by:** 42, 35

**Status:** ready-for-agent

Plan: [Shell](../specs/shell.md), Entscheidung 23 (dazu 21, 22). Wunsch des Nutzers vom 10. Dezember 2026, mit Bildschirmfoto des Fensters.

## Abnahmekriterien

- [x] Im Fenster „Session daneben öffnen“ stehen als erste zwei Karten immer „Neue Session“ und „Neues Terminal“, vor allen Sessions, auch wenn es keine Session gibt (dann ohne den Text „Keine Session verfügbar.“ als einzigen Inhalt).
- [x] Eine der beiden Karten wählen und dann eine Seite (Knopf oder Pfeiltaste) öffnet an dieser Seite des Ausgangsfeldes ein neues Feld, das aktiv wird: „Neue Session“ startet dort eine Session wie der Knopf „Neue Session“ der Karte im Raster (gleicher Start, gleiche Sperre ohne Claude Code), „Neues Terminal“ öffnet dort eine Shell wie „Neues Terminal“ (geht auch ohne Claude Code).
- [x] Ohne Claude Code ist die Karte „Neue Session“ gesperrt wie der Knopf in der Karte im Raster; „Neues Terminal“ bleibt an.
- [x] Ziehen einer der beiden Karten an einen Rand verhält sich wie Wählen und Seite, sofern Sessions sich dort ziehen lassen.
- [x] Die beiden Karten sind als neu erkennbar (Zeichen für Session bzw. Terminal), ohne erklärende Sätze; Texte auf Deutsch und Englisch.
- [x] Der Modus für ein leeres Feld („Session für das leere Feld“) bleibt, wie er ist: Das leere Feld bietet „Neue Session“ und „Neues Terminal“ schon selbst.
- [x] Tests für Auswahl, Seite, Sperre ohne Claude Code und das Öffnen beider Arten an jeder Seite; ein E2E-Fall.
- [x] `npm run check` und `npm run quality:change` grün.

## Comments

- 2026-12-10, angelegt aus dem Wunsch des Nutzers (Bildschirmfoto „Open a session beside“).
- 2026-12-10, Triage: Alle Kriterien sind auf der Basis von 42 baubar, keins hängt an einem parallelen Ticket. Wo der Plan schweigt: (1) Die Pfeiltasten wählen die Seite für alles Gewählte, auch für eine Session (das Fenster hatte noch keine); nur im Modus „daneben“, erst wenn etwas Wählbares gewählt ist. (2) „Keine Session verfügbar.“ steht nur noch im Modus für ein leeres Feld; daneben stehen immer die beiden Karten. (3) Zeichen: „Neue Session“ trägt das Plus wie die Karte im Raster (ein eigenes Session-Zeichen gibt es nicht), „Neues Terminal“ das Terminal-Zeichen wie sein Knopf. (4) Keine neuen Texte: die Karten nehmen „Neue Session“ und „Neues Terminal“ aus dem Katalog, die gesperrte Karte den Satz der Sperre als Tooltip wie im Raster; Überschrift, Hinweis und „Erst eine Session wählen.“ bleiben. (5) Am äußeren Rand geht beides wie bei Sessions (ganze Höhe bzw. Breite). (6) Scheitert der Start, geht das neue Feld wieder, wie bei „Neue Session“ neben dem aktiven Feld (terminal/35).
- 2026-12-10, Integration mit PR 20: umnummeriert von 50 auf 56, weil PR 20 `terminal/50` (`useXterm`) vergab. Beim Merge mit dem neu gestalteten Fenster (✕ oben, Seiten mit Pfeil, kein Titel der Auswahl unten) stehen die beiden Karten weiter vor den Sessions; „Keine andere Session zum Öffnen.“ und das sofortige Wählen der einzigen Session gelten nur noch für ein leeres Feld, daneben gibt es immer „Neues Terminal“.
- 2026-12-10, Übergabe in die Prüfspalte (`feature/terminal-shell`, nach dem Merge mit `origin/feature/new-areas-codebase-quality-session-templates` bis 31e2ce0b): `npm run check` grün (574 Testdateien, 6616 Tests bestanden, 29 übersprungen; Lint 0 Fehler; Budget und fallow ohne Befund, Deckel 34 von 39). `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` ohne neuen sperrenden Befund (drei geerbte Befunde wurden schlechter, nur Warnung: `tests/pty/programs.ts` `printed`, `SessionPicker.vue` `<template>`, `SessionTree.vue` `startsOf`). E2E fake: 165 Fälle bestanden, 0 übersprungen (`npm run build:e2e`, `node tests/e2e/run.mjs --stage=fake`; im ersten vollen Lauf scheiterte einmal `06-rueckfragen` „erklärt jede Berechtigung …“ beim Warten auf das neue Fenster, allein 4 von 4 grün, im zweiten vollen Lauf grün). Manuelle Prüfungen: `terminal/57`; Bau des Addons im CI: `terminal/58`.
  Alle Kriterien erfüllt. Der E2E-Fall (`29-daneben-neu`) öffnet nur ein Terminal; „Neue Session“ an jeder Seite sichern die Unit-Tests.
- 2026-12-10, nach dem Merge bis f800dc9a (Prozessbaum bei `force`/`shutdown` je `tree`, terminal/54 eingearbeitet): `npm run check` grün (585 Testdateien, 6724 Tests bestanden, 29 übersprungen; Deckel 33 von 37 und 27 von 27), `quality:change` ohne neuen sperrenden Befund, E2E fake 167 bestanden, 0 übersprungen; `test:pty` im Docker (Linux): Konformität 51 von 51.

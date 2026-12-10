---
stage: "verify"
---

# 60: Zur Zeile springen

**What to build:** Ein Klick auf `src/foo.ts:42` im Terminal öffnet die Datei an Zeile 42: Die Zeile steht im oberen Drittel, die Schreibmarke an ihrem Anfang.

**Type:** task

**Blocked by:** 59

**Status:** ready-for-agent

## Entscheidungen

Aus dem Grilling vom 2026-12-10 (Fragen Q8, Q13 bis Q16).

1. **Ziel merken:** `view.showFile` nimmt eine optionale Zielzeile und -spalte mit. Sie gilt als einmaliger Sprung je Feld im View-Store, nicht im Inhalt des Feldes (`Content`): So bleiben Verlauf und gespeicherte Anordnung unberührt (geändert nach dem Review, 2026-12-10, vom Nutzer bestätigt).
2. **Anzeige:** Die Zeile steht etwa im oberen Drittel des Editors; die Schreibmarke steht am Zeilenanfang, bei `:zeile:spalte` an der Spalte. Keine zusätzliche Hervorhebung.
3. **Bereiche:** `:42-50` springt zu Zeile 42, ohne Auswahl.
4. **Schon offen:** Ist die Datei schon in einem Feld, springt dieses Feld bei einem neuen Klick zur neuen Zeile. Ungespeicherte Änderungen bleiben.
5. **Ohne Editor:** Leseansicht von Markdown, Bilder und SVG übergehen die Zeile; die Datei öffnet einfach. Eine Zeile hinter dem Ende springt zur letzten Zeile. Keine Meldung.
6. **Nur einmal:** Das Ziel gilt für das Öffnen; danach bewegt sich die Schreibmarke frei, und ein Neuladen der Datei springt nicht zurück.

## Hinweise

- Der Editor ist ein durchsichtiges `<textarea>` über hervorgehobenem HTML mit `<pre>`-Spalte für die Zeilennummern (`src/renderer/src/components/preview/FilePreviewCode.vue`). Ein Sprung braucht dort Scrollen und `setSelectionRange`.
- Gespeicherte Anordnungen dürfen das Ziel nicht behalten (Schema der gespeicherten Anordnung prüfen).

## Abnahmekriterien

- [x] Unit-Test: `showFile` mit Zeile legt das Ziel am Feld ab; ein zweiter Aufruf für dieselbe Datei mit anderer Zeile setzt das neue Ziel im selben Feld.
- [x] Komponententest `FilePreviewCode`: Mit Ziel steht die Schreibmarke am Anfang der Zeile (oder an der Spalte) und die Zeile im oberen Drittel; Zeile hinter dem Ende geht zur letzten Zeile; ungespeicherte Änderungen bleiben.
- [x] Markdown in der Leseansicht und Bilder öffnen mit Ziel ohne Fehler und ohne Meldung.
- [x] Ein Klick auf `pfad:42` und `pfad:42-50` im Terminal springt zu Zeile 42, `pfad:42:7` an Spalte 7.
- [x] Die gespeicherte Anordnung enthält kein Ziel.
- [x] Ein E2E-Fall: Die Session gibt `pfad:zeile` aus, der Klick öffnet die Datei, die Schreibmarke steht in dieser Zeile.

## Comments

- 2026-12-10, angelegt aus dem Grilling „Dateipfade im Terminal anklickbar“.
- 2026-12-10, gebaut in Welle 2, Prüfung am Ende: 5160a621, da152d81, 928f1134, 5a1e3966, 2c1aebb3, 7371843e. Abweichung von Entscheidung 1: Das Ziel steht nicht in `Content`, sondern als einmaliger Sprung je Feld im View-Store (`jumpOf`/`takeJump`); so bleiben Verlauf und gespeicherte Anordnung unberührt. Logik in `src/renderer/src/preview/line-target.ts`. OSC-8-Links mit `file://` öffnen ohne Zeile.
- 2026-12-10, nach Review und Politur in die Prüfspalte: `LinePosition` und `LineTarget` sind ein Typ (`LineTarget`), `endLine` entfällt; Rechnung in `jumpScroll`/`scrollFor` (`line-target.ts`); offene Sprünge verfallen, wenn das Feld schließt oder eine andere Datei zeigt; Tests des Sprungs in `FilePreview.jump.test.ts`; E2E prüft `pfad:zeile:spalte` und `pfad:zeile`.
  - Ergebnisse: wie terminal/59 (`check` grün, `quality:change` ohne neuen Befund, E2E 150 von 150).
  - Bekannte Grenzen: Ein Tabulator zählt als eine Spalte für das seitliche Scrollen. Beim Sprung nimmt der Editor den Fokus. OSC-8-Links mit `file://` öffnen ohne Zeile.
  - Von Hand prüfen: Sprung in einer langen Datei (Zeile im oberen Drittel), mit Spalte in einer langen Zeile.
- 2026-12-10, umnummeriert (55/56 waren auf dem PR-Branch vergeben) und mit dem PR-Branch (aaccac08) zusammengeführt (f83f2439, 2f7d1109): `npm run check` grün (595 Testdateien, 6839 Tests, lange Dateien 27 von 27), `npm run quality:change -- --base feature/new-areas-codebase-quality-session-templates` ohne neuen Befund, E2E-Stufe `fake` 169 von 169. Shell-Terminals (`ShellTerminal.vue`) haben keine Dateilinks; der Arbeitsordner einer Shell ist nicht bekannt (eigene Entscheidung).

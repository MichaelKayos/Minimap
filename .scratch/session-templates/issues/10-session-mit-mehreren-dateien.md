---
stage: verify
---
# 10: Session mit mehreren markierten Dateien

**What to build:** „Neue Session mit Datei…“ im Explorer nimmt alle markierten Dateien als Erwähnungen (`@a @b …`) in den Prompt, wenn die angeklickte Datei zur Mehrfachauswahl gehört.

**Type:** task

**Status:** claimed

## Abnahmekriterien

- [x] Ist die angeklickte Datei Teil einer Mehrfachauswahl, setzt „Neue Session mit Datei…“ alle markierten Dateien als Erwähnungen in den Prompt (Reihenfolge wie im Baum), an den Anfang oder an die Stelle von `{{datei}}`/`{{file}}`; markierte Ordner und nicht erwähnbare Einträge fallen weg.
- [x] Ist sie nicht Teil der Auswahl, gilt wie bisher nur die angeklickte Datei.
- [x] Der Menüeintrag nennt bei mehreren Dateien deren Zahl (z. B. „Neue Session mit 3 Dateien…“).
- [x] Tests für Einsetzen mehrerer Erwähnungen (mit und ohne Platzhalter) und für die Auswahl-Regel; e2e mit Mehrfachauswahl.

## Comments

- Entscheidung des Nutzers (2026-12-07): alle markierten Dateien als Erwähnungen. Hängt an der Mehrfachauswahl aus dateien/24 (PR #26, `targets` im Kontextmenü); erst umsetzbar, wenn beide Zweige zusammen sind.

Umgesetzt (Commit „Session Templates: Session mit mehreren markierten Dateien (Ticket 10)“), nach dem Merge von dateien/24 (PR #26). Geprüft: `npm run typecheck`, `npm run lint`, `npm test` (1611 bestanden, 14 übersprungen). E2E, Stufe „fake“ (`node tests/e2e/run.mjs --stage=fake`, Build nach den Änderungen): 141 bestanden, 3 übersprungen, keiner gescheitert.

Neue Tests: `mention.test.ts` (`sessionFiles`: ohne Auswahl nur die angeklickte Datei; zur Auswahl gehörend alle markierten Dateien in Baumreihenfolge; sonst nur die angeklickte; Ordner und nicht erwähnbare Einträge fallen weg; auf einem Ordner oder wenn nichts bleibt, kein Eintrag), `session-start.test.ts` (mehrere Erwähnungen an der Stelle von `{{datei}}`, am Anfang, und ohne Vorlage), `entry-menu.test.ts` (Zahl im Eintrag de/en, Einzahl bei einer Datei), `terminals.test.ts` (Zahl an den Hauptprozess; die Wahl erwähnt alle Dateien; `entryMenuTargets` gibt „Löschen …“ weiter die ganze Auswahl samt Ordnern), `explorer.test.ts` (Vertrag: `newSessionFiles` ganze Zahl ab 1). E2E „nimmt bei „Neue Session mit Datei…“ alle markierten Dateien in Baumreihenfolge mit“: README.md, dann Strg-Klick auf die Notiz und den Ordner `docs`; Menü „Neue Session mit 2 Dateien…“ und „Löschen …“; auf `docs` kein Eintrag; Prompt `@"Meine Notiz (alt).md" @README.md` (Baumreihenfolge, nicht Klickreihenfolge) ohne Vorlage, am Anfang und hinter `/grilling`; „Weiter“ übernimmt ihn in „Neue Session“; eine Datei außerhalb der Auswahl gibt nur sich selbst.

Entscheidungen:
- Die Regel steht rein in `sessionFiles` (`src/renderer/src/mention.ts`). Der Explorer rechnet sie beim Öffnen des Menüs aus den Zeilen (Art, Verweis) und gibt sie `showEntryMenu` als eigenes Feld `sessionFiles` neben `targets`; die Ziele von „Löschen …“ bleiben ungefiltert. `entryNewSessionChosen` liest das eigene Feld, nicht `entryMenuTargets`. Zahl im Menü und Erwähnungen im Prompt stammen so aus demselben Stand.
- Die Pfade der Auswahl sind relativ zur Umgebung (`ExplorerRow.path`), nicht absolut; umgerechnet wird nichts, die Erwähnung entsteht wie bei `mentionOf(row)` über `entryMention(link, path)`.
- Der Eintrag steht nur auf einer Datei (wie bisher nie auf einem Ordner, auch wenn er markiert ist). Ist die angeklickte Datei selbst nicht erwähnbar, gehört aber zur Auswahl, steht der Eintrag mit den übrigen Dateien da; bleibt nichts, fehlt er.
- Bleibt nur eine Datei übrig (etwa Datei plus Ordner markiert), heißt der Eintrag wie bisher „Neue Session mit Datei…“.
- Vertrag (ADR 0002): `explorer.showMenu` behält `newSession: boolean` und bekommt `newSessionFiles` (optional, ganze Zahl 1…`MAX_DELETED`, ohne Angabe 1). Ab 2 nennt der Eintrag die Zahl.
- Englisch in Großschreibung wie der bestehende Eintrag: „New Session with 3 Files…“.
- Die Erwähnungen stehen durch ein Leerzeichen getrennt (`@a @b`) und werden wie eine einzelne eingesetzt; `freeSessionPrompt` blieb unverändert. Die Auswahl sagt „Mit 3 Dateien.“, „Keine Vorlage“ „Nur die Dateien im Prompt.“ (neue Texte `forFiles`, `noneDescriptionFiles`, `noneHintFiles`; `TemplatePicker` bekommt dafür `files`).
- Die Auswahl zählt nur sichtbare Zeilen (`store.rows`), wie bei „Löschen …“.

Nicht geprüft:
- Die laufende App außerhalb des e2e; mit einem echten `claude` (mehrere Erwähnungen in einem Prompt).
- macOS (Cmd-Klick) und Linux; nur Windows im e2e.
- Die Stufen „real“, „sprache“ und „englisch“ wurden nicht gestartet; der englische Text ist nur im Unit-Test geprüft.

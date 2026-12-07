---
stage: verify
---
# 07: Vorlagen für „Neue Session“ im Session-Raster

**What to build:** Der Knopf „Neue Session“ im Session-Raster wird ein Split-Button: Der Pfeil öffnet die Vorlagenauswahl für den neuen Einstieg `session` (ohne Feature), und die gewählte Vorlage füllt den Prompt im Dialog „Neue Session“ vor.

**Type:** task

**Blocked by:** 05, 06

**Status:** claimed

## Abnahmekriterien

- [x] Es gibt den Einstieg `session` („Session ohne Feature“) im Modell, im Reiter „Vorlagen“ und in der Dokumentation des Dateiformats.
- [x] Der Hauptknopf „Neue Session“ im Session-Raster verhält sich wie bisher (Dialog mit leerem Prompt).
- [x] Der Pfeil daneben öffnet die Vorlagenauswahl mit den Vorlagen für `session` und Vorschau; „Weiter“ öffnet den Dialog „Neue Session“ mit dem gewählten (ggf. bearbeiteten) Prompt, Ordner, Worktree und Modell bleiben wählbar.
- [x] Eingebaute Vorgaben für `session` in de und en: Idee zu Feature, Worktree vorbereiten, Recherche und Grilling (ohne Ticket-Platzhalter); keine ist Standard.
- [x] Tests decken den Einstieg, die Vorgaben und das Vorfüllen des Dialogs ab.

## Comments

- Wunsch des Nutzers (2026-12-07): Vorlagen auch ohne Feature nutzen, etwa um einen Worktree vorzubereiten oder aus einer Idee erst Feature und Tickets zu machen. Entscheidungen in `spec.md` unter „Umfang“ und „Festlegungen für die Umsetzung“.

Umgesetzt (Commit zu Ticket 07 und Nachtrag „Zeile „Session ohne Feature“ im Reiter „Vorlagen“ geprüft“). Geprüft: `npm run typecheck`, `npm run lint`, `npm test` laufen durch. E2E, Stufe „fake“ (`node tests/e2e/run.mjs --stage=fake`, Build nach dem Commit zu Ticket 08): 134 bestanden, 2 gescheitert. Gescheitert waren der bekannte wacklige Zwischenablage-Fall („zeigt den Befehl zum Kopieren …“) und eine Prüfung im neuen Fall zu Ticket 08 (`toHaveValue` schneidet das Leerzeichen am Ende ab, jetzt über `getValue` geprüft). Danach liefen einzeln (`MINIMAP_E2E_GREP`) die Fälle zu session-templates/06, /07 und /08 und der Zwischenablage-Fall durch (4 bestanden). Die Stufen „real“, „sprache“ und „englisch“ wurden nicht gestartet.

Neue Tests: `templates.test.ts` (Einstieg `session` lesen/schreiben; kein stiller Standard, eine markierte gilt), `builtin-templates.test.ts` (vier Vorgaben nur für `session`, keine Standard, ohne `target`; nur `{{datei}}`/`{{file}}`, Skill bleibt vorn, gefüllt ohne Rest-Platzhalter), `session-start.test.ts` (Füllen ohne Datei, mit und ohne Platzhalter, leerer Text, ohne Konfiguration), `template-form.test.ts` (Zeile „Session ohne Feature“: „Standard: keine“). Im e2e „füllt aus dem Raster mit einer Vorlage ohne Feature den Dialog „Neue Session“ vor“: Pfeil startet keine Session, Auswahl „Neue Session mit Vorlage“ mit den vier Vorgaben ohne „Standard“, Esc schließt sie mit `defaultPrevented` und gibt den Fokus an den Pfeil, „Weiter“ öffnet „Neue Session“ mit dem bearbeiteten Prompt (Startordner und Modell sichtbar, kein Ticket-Block), „Mit Optionen“ öffnet den Dialog weiter leer. Im e2e des Reiters (Ticket 06) zusätzlich: Zeile „Session ohne Feature“ mit „Standard: keine“.

Entscheidungen:
- Hauptknopf: Die große Karte „Neue Session“ (`.new-session`) startet heute sofort eine Session (Alt öffnet den Dialog); den Dialog mit leerem Prompt öffnet „Mit Optionen“ darunter. Der Pfeil sitzt darum neben „Mit Optionen“ (Split-Button „Mit Optionen ▾“). Beide Knöpfe verhalten sich wie bisher, `.new-session` ist unverändert. Der Pfeil liegt über der Klickfläche der Karte.
- Grilling und Recherche: statt `session` bei den bestehenden Vorgaben `grilling` und `recherche` einzutragen, zwei eigene Vorgaben „Grilling ohne Ticket“ (`grilling-ohne-ticket`) und „Recherche ohne Ticket“ (`recherche-ohne-ticket`). Eine Vorlage hat einen Text für alle ihre Einstiege; `{{ticket}}` und `{{spezifikation}}` und „halte es im Ticket fest“ lassen sich ohne Ticket nicht sinnvoll füllen, und die Datei aus dem Explorer (Ticket 08) stünde sonst vor dem Skill (`@pfad /grilling`). Die neuen nutzen `{{datei}}`/`{{file}}` hinter dem Skill. Mit „Idee zu Feature“ (`idee-zu-feature`) und „Worktree vorbereiten“ (`worktree-vorbereiten`) sind es vier, alle nur für `session`, keine Standard. Der eingebaute Satz hat damit 13 Vorlagen; „Vorlagen anlegen …“ legt auch diese vier an.
- Kein stiller Standard für `session`: `defaultFor` nimmt dort nur eine Vorlage mit `default: [session]`, nie die erste nach ID. Die Auswahl zeigt dann keine Marke „Standard“, der Reiter „Standard: keine“. Eine markierte ist in der Auswahl nur vorgewählt; „Mit Optionen“ bleibt ohne Vorlage. In `docs/agents/issue-tracker.md` beschrieben.
- Platzhalter für `session`: nur `{{datei}}`/`{{file}}`, im Raster leer; Leerraum am Zeilenende und Leerzeilen am Anfang, die ein leerer Platzhalter hinterlässt, fallen weg. Andere Platzhalter bleiben stehen. Das Füllen braucht keine Workflow-Konfiguration.
- Die Auswahl heißt hier „Neue Session mit Vorlage“, mit dem Satz „Ohne Feature. Ordner, Worktree und Modell kommen im nächsten Schritt.“; ihr Knopf heißt „Weiter“.
- `DialogPreset.ticket` ist jetzt optional. Ohne Ticket zeigt „Neue Session“ Name und Prompt oben, die Optionen (Modell, Aufwand, Rechte) offen und keinen Ticket-Block; beim Start geht keine Ticket-Verknüpfung mit.
- Esc in der Auswahl ruft `preventDefault` auf und schließt sie selbst (`TemplatePicker`), für alle Einstiege. Damit lässt der Esc-Handler des Rasters auf dem anderen Zweig (app-rahmen/21) den Filter stehen.

Nicht geprüft:
- Ob der Esc-Handler aus PR #24 wirklich auf `defaultPrevented` achtet: Er ist auf diesem Zweig nicht da; geprüft ist nur, dass das Ereignis am Fenster `defaultPrevented` trägt.
- Die Wahl eines Worktrees im Dialog nach „Weiter“: nur, dass Startordner und Optionen wählbar sind; der Dialog ist sonst unverändert.
- Die laufende App außerhalb des e2e; mit einem echten `claude`.

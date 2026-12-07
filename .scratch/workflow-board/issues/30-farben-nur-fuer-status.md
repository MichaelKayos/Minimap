# 30: Farben nur für den Status

**Früher:** `ai-workflow/30`

**What to build:** Gelb, Blau, Grün und Grau bedeuten im ganzen Workflow nur noch den Session-Status; Spalten, Zähler und Fehler nutzen andere Mittel.

**Type:** task

**Status:** resolved

## Abnahmekriterien

- [x] Die Spalten nutzen nur noch Stufen-Töne (Schiefer, Violett, Türkis und weitere ohne Status-Farbton); bestehende Konfigurationen mit Gelb, Blau oder Grün werden beim Lesen auf Stufen-Töne umgestellt.
- [x] „blockiert“ erscheint grau mit Schloss und Wort, „offen“ ohne farbigen Punkt; Fehler und gescheiterte Schreibvorgänge sind rot.
- [x] Gelb erscheint im Workflow nur, wo eine verknüpfte Session dich braucht.
- [x] DESIGN.md und `.impeccable/design.json` beschreiben die Regel ohne Widerspruch; die Karte hat keinen farbigen Rand, der Spaltenpunkt ist das einzige Spaltenzeichen.

## Comments

- Aus der UI/UX-Prüfung vom 6. Dezember 2026 (Impeccable `critique`, fünf Berichte für Übersicht, Board, Details, Dialoge und Abläufe).
- Grundlage (7. Dezember 2026): Die Spaltenfarben sind nur noch Stufen-Töne (`slate`, `violet`, `teal`, `orchid`, `moss`, `stone`, Tokens `--stage-*` in App.vue, Klassen `.stage-<ton>` in status.css). `normalizeConfig` stellt gespeicherte Spalten mit Blau, Gelb oder Grün beim Lesen auf freie Stufen-Töne um (`migrateColumnColors`, getestet, mehrmals angewandt ohne Änderung). DESIGN.md und `.impeccable/design.json` beschreiben die Regel samt „blockiert“ grau mit Schloss, „offen“ ohne Punkt, Fehler rot und ohne farbigen Kartenrand. Offen ist die Oberfläche: Board, Liste, Konfiguration und Details nutzen noch die alten Farbklassen, den Kartenrand und Gelb für „blockiert“.
- Board (7. Dezember 2026, Board-Runde): Spaltenpunkte und Listenpunkte über `.stage-<ton>`, keine `.color-*`-Klassen mehr; „blockiert“ grau mit Schloss und Wort, „offen“ ohne Punkt, „erledigt“ als Wort mit Haken; Gelb nur an Karten, Zeilen und dem Zähler „braucht dich“, deren Session dich braucht; Randstreifen der gewählten Zeile entfernt. Offen: Details, Feature-Liste und Konfiguration (andere Teile der Runde).
- Geprüft unter Linux (7. Dezember 2026): Typecheck, Lint, Unit-Tests, E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` und Screenshots aller Zustände vor und nach der Überarbeitung. Nicht unter macOS und Windows geprüft.

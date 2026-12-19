---
stage: build
---

# 06: Übersicht „Kosten“

**What to build:** Eine eigene Seite je Ordner zeigt Tokens, Kosten und Dauer für den Ordner mit Aufschlüsselung nach Epic, Feature, Ticket-Typ, Session, Provider, Modell, Effort und Tag, mit Export als CSV. Kosten erscheinen sonst nirgends in der App.

**Type:** task

**Blocked by:** 03, 04, 05, 12, 13

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Ein Knopf „Kosten“ öffnet die Seite: im Kopf des Session-Rasters neben „Features“, „Beendet“ und „Archiv“, und im Kopf der Feature-Liste neben „Workflow konfigurieren“. Sonst zeigt die App keine Beträge: Kacheln, Session-Baum, Seitenleiste, Board, Feature-Überschriften und Ticket-Details bleiben unverändert.
- [ ] Die Seite folgt dem Muster der App: Zurück-Link, Überschrift „Kosten“, Metazeile (Basisordner, Zeitraum, „Sessions dieses Rechners“), rechts Zeitraum (7 Tage, 30 Tage, Alles), „Preise konfigurieren“ (ruhiger Knopf wie „Workflow konfigurieren“, öffnet den Dialog aus Ticket 08) und „CSV exportieren“.
- [ ] Eine Summenzeile zeigt geschätzten und gemeldeten Betrag, Tokens (Eingabe und Ausgabe getrennt), Laufzeit, Modellzeit und Zahl der Sessions. Darunter steht sichtbar (nicht im Tooltip), worauf der Betrag beruht: API-Preise oder eigene Preise mit Stand, dass ein Abo diesen Betrag nicht kostet, gemeldete Beträge und eine laufende Session.
- [ ] Die Kennzahlen aus 12 stehen bei der Summe des Ordners, je Epic und je Feature: Werkzeugaufrufe (davon fehlgeschlagen), Subagenten, geänderte Dateien, Zeilen hinzugefügt und entfernt, Prompts. Eine Aufschlüsselung nach Werkzeug zeigt Aufrufe und Fehler.
- [ ] Ein unbekannter Preis erscheint nie als 0,00 $, sondern als „Preis unbekannt“ oder „+ unbekannt“. Die Summenzeile nennt Tokens und Modell ohne Preis und verlinkt „Preis eintragen“.
- [ ] Aufbau nach Variante A des Klick-Dummys: Verlauf je Tag, Features als Zeilen wie in der Feature-Liste mit Betrag, Tokens und „% des Ordners“, „Ohne Ticket“ abgesetzt darunter, dann die fünf teuersten Sessions als Tabelle. Ein Klick führt zu den Seiten aus Ticket 07.
- [ ] Die Features lassen sich nach Epic gruppieren, mit einer Summe je Epic (jede Session einmal) und „Ohne Epic“. Aufschlüsselungen nach Ticket-Typ (task, bug, research …), nach Provider, nach Modell und nach Effort zeigen Betrag, Tokens und Anteil.
- [ ] Ein Zeitraum ohne Tokens zeigt „Keine Tokens in den letzten 7 Tagen“, den letzten aktiven Tag und „Alles anzeigen“.
- [ ] Der Verlauf je Tag ist mit der Tastatur bedienbar (Pfeiltasten, Pos1, Ende, Esc) und sagt Tag, Betrag und Tokens an.
- [ ] Beträge nutzen keine Statusfarben. Balken und Verlauf sind neutral (DESIGN.md, „The Colour Is State Rule“).
- [ ] Export als CSV über den Speichern-Dialog des Systems, mit einer Zeile je Session, Provider, Modell, Effort und Tag. Spalten mindestens: Session-ID, Provider, Modell, angefragtes Modell, Effort, Beginn und Ende (ISO 8601 mit Zone), Laufzeit und Modellzeit (Sekunden), Tokens Eingabe, Ausgabe, Cache schreiben, Cache lesen, gemeldeter Betrag (je Session und Modell, nicht je Tag), geschätzter Betrag, Ticket, Ticket-Typ, Feature, Epic, dazu je Session die Kennzahlen aus 12 (Werkzeugaufrufe, fehlgeschlagen, Subagenten, geänderte Dateien, Zeilen hinzugefügt, Zeilen entfernt, Prompts, Turns, Verdichtungen). Pfade stehen nicht im CSV.
- [ ] Mit der Tastatur bedienbar, Deutsch und Englisch, Komponententests mit der Fake-API, ein E2E-Fall mit einem Fixture-Transkript.

## Comments

- 2026-12-19: Gebaut in Welle 4 (implement-feature) in drei Teilen: Basis der Oberfläche (`626d186e2`, `555611c12`), Hauptprozess und Vertrag (`d26220296`, `e8dbe25b8`, `dc8d41254`), Seite (`a15abf031` … `a7b4e7fd8`) auf `worktree-kosten-felder`. Der Knopf „Kosten“ steht im Raster neben „Beendet“ und „Archiv“ (einen Knopf „Features“ gibt es dort nicht) und in der Feature-Liste vor „Workflow konfigurieren“. Zeilen führen erst mit 07 weiter. E2E-Fall `tests/e2e/jobs/07-backlog-steuern/kosten-ueberblicken.e2e.mjs` geschrieben, läuft in der Prüfung am Ende.

- 2026-12-19: Triage für den Bau (implement-feature, PR #118): bereit. Der Klick-Dummy ist eine statische Seite (`prototype/index.html`), kein Werkbank-Entwurf; die Seite wird nach ihm neu gebaut. Den Knopf „Preise konfigurieren“ mit seinem Dialog setzt 08 in den Kopf der Seite; 06 lässt dort Platz dafür.

- 2026-12-08: Nach dem Klick-Dummy geändert. Kosten erscheinen nur in eigenen Ansichten, nicht im Board, nicht an Kacheln und nicht in der Seitenleiste.
- 2026-12-08: Variante A gewählt, B verworfen. Kriterien nach Critique und Polish des Dummys nachgeführt (sichtbare Einordnung, unbekannte Preise, leerer Zeitraum, Tastatur im Verlauf, teuerste Sessions).

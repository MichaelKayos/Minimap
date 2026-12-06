# 17: Neue Session im Feature

**What to build:** Das Board eines Features hat einen Knopf **Neue Session**. Er startet ohne Dialog und ohne Ticket gleich eine Session im Rahmen des Features. Gedacht für Befunde beim Testen: Screenshot machen, Session starten, Screenshot einfügen, gleich daran arbeiten. Siehe [Spezifikation](../spec.md).

**Blocked by:** 11, 14

**Status:** resolved

## Abnahmekriterien

- [x] **Neue Session** im Kopf des Boards startet mit den gemerkten Optionen aus „Neue Session“ im Ordner der Umgebung, ohne Dialog. Name ist der Name des Features.
- [x] Die erste Nachricht nennt Feature, Ordner, Spezifikation, Tickets, CLAUDE.md und issue-tracker.md, sagt, dass gleich ein Befund folgt (oft ein Screenshot), und lässt die Session auf die nächste Nachricht warten.
- [x] Kleine Korrekturen setzt die Session direkt um; wird mehr daraus, schlägt sie zuerst ein Ticket unter `issues/` vor.
- [x] Die Session hängt an keinem Ticket, und keine Ticketdatei ändert sich. Ein abgelehnter Start hinterlässt nichts.
- [x] In einem eingestellten Feature ist der Knopf gesperrt. Scheitert der Start, nennt ein Hinweis den Grund.

## Comments

- Die erste Nachricht ist fest, nicht einstellbar wie die Vorlagen für Tickets und neue Features. Wer mehr braucht: „Neue Session“ im Raster öffnet weiter den Dialog mit allen Optionen.
- Den Screenshot fügt man im Terminal der Session ein, wie in `claude` sonst auch. Das Einfügen von Bildern ist nicht Teil dieses Tickets und nicht eigens geprüft.
- Geprüft unter Linux: Typecheck, Lint, Unit-Tests und E2E `Workflow-Board (ai-workflow/09)` in der Stufe `fake` (Start, Vertrauensfrage abgelehnt, Tickets unverändert). Nicht unter Windows und macOS geprüft (siehe 09).

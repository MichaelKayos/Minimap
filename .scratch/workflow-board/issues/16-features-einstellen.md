# 16: Features einstellen

**Früher:** `ai-workflow/16`

**What to build:** Ein Feature lässt sich im Dialog **Bearbeiten** des Boards einstellen (sunset) und wiederbeleben (Ticket 18). `spec.md` bekommt `**Status:** sunset` und optional `**Sunset reason:**`; der Ordner bleibt, wo er ist. Offene Tickets werden nach Rückfrage auf `wontfix` gesetzt, mit einem Vermerk unter „Comments“. Siehe [Spezifikation](../specs/ai-workflow.md).

**Blocked by:** 03, 06, 15

**Status:** resolved

## Abnahmekriterien

- [x] „Feature einstellen“ öffnet einen Dialog mit optionalem Grund, der sagt, wie viele offene Tickets auf `wontfix` gesetzt werden.
- [x] Bestätigt, bekommen zuerst die offenen Tickets `wontfix` und einen Vermerk unter „Comments“, dann `spec.md` den Status `sunset` und den Grund. Fehlt `spec.md`, entsteht sie. Geschlossene, `wontfix`- und archivierte Tickets bleiben, wie sie sind.
- [x] Die Feature-Übersicht blendet eingestellte Features aus; „Eingestellte zeigen“ zeigt sie mit Kennzeichen.
- [x] Das Board eines eingestellten Features zeigt Status und Grund. Neue Tickets, Verschieben und Session-Starts gehen dort nicht, auch nicht über den Hauptprozess beim Anlegen.
- [x] „Wiederbeleben“ setzt den Status in `spec.md` auf `active` und entfernt den Grund. Die `wontfix`-Tickets bleiben `wontfix`.

## Comments

- Gewünscht war: Statuszeile in `spec.md` statt Verschieben nach `_archive/`, und offene Tickets werden `wontfix`.
- Erst die Tickets, dann `spec.md`: Scheitert ein Ticket, bleibt das Feature aktiv, die Meldung nennt, wie viele schon `wontfix` sind, und ein zweiter Versuch macht weiter. Ein Ticket, das sich gerade ändert, wird bis zu dreimal neu gelesen.
- Der Vermerk unter „Comments“ nennt Datum, Grund und den Status vorher, in der Sprache der App.
- Einstellen und Wiederbeleben waren zuerst Knöpfe im Kopf des Boards; auf Wunsch liegen sie jetzt im Dialog **Bearbeiten**. Das Board eines eingestellten Features sagt, dass Wiederbeleben dort geht.
- Wiederbeleben setzt `Status: active` und nicht den Zustand vor dem Einstellen zurück; `wontfix`-Tickets bleiben, wie sie sind.
- Nur lesen gilt in der Oberfläche (Board, Details, Dialog-Start) und beim Anlegen im Hauptprozess. Änderungen an Tickets über `workflow.update` prüft der Hauptprozess nicht gegen das eingestellte Feature.
- Offen: `wontfix` zählt wie bisher zu „offen“, auch im eingestellten Feature (siehe Board-Zähler).
- Geprüft unter Linux: Typecheck, Lint, Unit-Tests und E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake`. Nicht unter Windows und macOS geprüft (siehe 09).

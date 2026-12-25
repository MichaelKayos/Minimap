# 38: Studio: Canvas zeigen, beobachten und speichern

**What to build:** Eine Canvas-Datei lässt sich in einem Feld des Fensters zeigen, als Strom beobachten und über Fenster, CLI und MCP speichern.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68, 37

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 121, 97, 107

**Anforderungen:** A2, A4, A5, A11

Einträge (3): `canvas.show`, `canvas.watchFiles`, `canvas.save`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-studio.md), Gruppe ST-7.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Lesende Operationen verlangen die Stufe der Tabelle, schreibende `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer und Stufe; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] Was heute nur als Ereignis antwortet, antwortet als Ergebnis oder als Strom mit Momentaufnahme; ein Paar aus Beobachten und Abbestellen wird ein Strom.
  - Prüfung: standard · Test je betroffener Operation · manual
- [ ] `canvas.show` ist eine Operation mit der Wirkung `navigate` ab `view` (E121): Sie zeigt die Canvas in einem Feld des Fensters und antwortet ohne Fenster mit `no-window`.
  - Prüfung: standard · Test im Zusammenbau mit und ohne Fenster · manual
- [ ] `canvas.watchFiles` ist kein eigener Strom mehr: Die Dateiknoten kommen im Strom der Canvas, und der Slot ist nur der Schlüssel des Abos im Fenster, kein Argument der Operation.
  - Prüfung: standard · Test: ein Strom liefert Inhalt und Dateiknoten · manual
- [ ] `canvas.save` schreibt nur gegen den gelesenen Stand; mit `create` legt es eine gelöschte Datei wieder an, sonst antwortet es mit einem geschlossenen Grund.
  - Prüfung: critical · Test je Fall · manual

## Comments

# 26: Dialog „Neue Session“

**What to build:** Mit Alt+Klick oder Cmd+Shift+N wählt der Nutzer vor dem Start Ordner, Model, Effort, Berechtigungsmodus, Name und erste Nachricht. Die Werte merkt sich die App pro Umgebung für den Schnellstart. [Spezifikation](../spec.md) Abschnitt 7.2 und 7.3.

**Blocked by:** 25 (Neue Session per Schnellstart)

**Status:** ready-for-agent

- [ ] Dialog als Fenster über dem Raster; Cmd+Enter startet, Esc bricht ab
- [ ] Felder und Schalter wie in Abschnitt 7.3; `bypassPermissions` steht unten und ist rot markiert; kein `--agent`
- [ ] Startordner: Suchfeld wie Cmd+P, nur Ordner, nichts außerhalb der Umgebung
- [ ] „Standard“: Findet die App einen Wert in den Claude-Einstellungen, steht „Standard (Wert)“, sonst „Standard“; bei „Standard“ wird kein Schalter gesetzt
- [ ] Gemerkt pro Umgebung: Model, Effort, Berechtigungsmodus, Startordner; nie `bypassPermissions`; Name und erste Nachricht sind jedes Mal leer
- [ ] Abschnitt 11 geklärt und im Ticket notiert: genaue Einstellungs-Schlüssel und Reihenfolge der Quellen

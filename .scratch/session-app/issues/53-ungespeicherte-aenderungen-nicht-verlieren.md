# 53: Ungespeicherte Änderungen nicht verlieren

**What to build:** Hat eine Datei ungespeicherte Änderungen (`*` in der Kopfzeile), fragt die App bei jedem Weg, der sie verlässt, mit „Speichern“, „Verwerfen“ und „Abbrechen“. „Abbrechen“ lässt alles, wie es war. Ohne ungespeicherte Änderungen fragt die App nie. Bezug: [Spezifikation](../spec.md) Abschnitte 8.2 und 9.7.

**Blocked by:** 52 (Textdatei direkt in der Vorschau bearbeiten und speichern)

**Status:** ready-for-agent

- [ ] Die Rückfrage kommt bei: Esc, „◀ Raster“, einer anderen Datei aus Explorer oder Cmd+P in derselben Hälfte, dem Schließen der Hälfte (✕), dem Ziehen einer Session oder Datei in diese Hälfte, dem Wechseln oder Schließen der Umgebung, dem Schließen des Fensters und Cmd+Q
- [ ] „Speichern“ speichert und führt den Weg dann aus; schlägt das Speichern fehl, bleibt die Datei offen und die Fehlermeldung erscheint
- [ ] „Verwerfen“ führt den Weg aus, ohne zu speichern; „Abbrechen“ und Esc im Dialog lassen die Datei mit allen Änderungen offen
- [ ] Bei Cmd+Q oder dem Schließen des Fensters mit mehreren geänderten Dateien (geteilte Ansicht) fragt die App für jede oder einmal mit Liste; das Zusammenspiel mit der bestehenden Rückfrage beim Beenden (Abschnitt 9.7) ist geklärt und notiert
- [ ] Ohne ungespeicherte Änderungen erscheint nirgends eine Rückfrage
- [ ] Spezifikation und `docs/user-flows.md` nennen die Rückfrage und wann sie kommt
- [ ] E2E-Test: ändern, Esc → Rückfrage; „Abbrechen“ behält Text und `*`; „Verwerfen“ verlässt ohne Schreiben; „Speichern“ schreibt und verlässt

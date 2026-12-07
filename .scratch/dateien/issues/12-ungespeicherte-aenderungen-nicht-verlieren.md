# 12: Ungespeicherte Änderungen nicht verlieren

**Früher:** `session-app/53`

**What to build:** Hat eine Datei ungespeicherte Änderungen (`*` in der Kopfzeile), fragt die App bei jedem Weg, der sie verlässt, mit „Speichern“, „Verwerfen“ und „Abbrechen“. „Abbrechen“ lässt alles, wie es war. Ohne ungespeicherte Änderungen fragt die App nie. Bezug: [Spezifikation](../../sessions/specs/session-app.md) Abschnitte 8.2 und 9.7.

**Blocked by:** 11 (Textdatei direkt in der Vorschau bearbeiten und speichern)

**Status:** resolved

- [x] Die Rückfrage kommt bei: Esc, „◀ Raster“, einer anderen Datei aus Explorer oder Cmd+P in derselben Hälfte, dem Schließen der Hälfte (✕), dem Ziehen einer Session oder Datei in diese Hälfte, dem Wechseln oder Schließen der Umgebung, dem Schließen des Fensters und Cmd+Q
- [x] „Speichern“ speichert und führt den Weg dann aus; schlägt das Speichern fehl, bleibt die Datei offen und die Fehlermeldung erscheint
- [x] „Verwerfen“ führt den Weg aus, ohne zu speichern; „Abbrechen“ und Esc im Dialog lassen die Datei mit allen Änderungen offen
- [x] Bei Cmd+Q oder dem Schließen des Fensters mit mehreren geänderten Dateien (geteilte Ansicht) fragt die App für jede oder einmal mit Liste; das Zusammenspiel mit der bestehenden Rückfrage beim Beenden (Abschnitt 9.7) ist geklärt und notiert
- [x] Ohne ungespeicherte Änderungen erscheint nirgends eine Rückfrage
- [x] Spezifikation und `docs/user-flows.md` nennen die Rückfrage und wann sie kommt
- [x] E2E-Test: ändern, Esc → Rückfrage; „Abbrechen“ behält Text und `*`; „Verwerfen“ verlässt ohne Schreiben; „Speichern“ schreibt und verlässt

- Umgesetzt mit einer eigenen Rückfrage in der Oberfläche (`AskDialog.vue`, Store `editing`) statt eines nativen Dialogs, damit sie sich testen lässt. Jede Datei meldet sich je Hälfte an. Die Wege des Stores (`back`, `closeHalf`, `showFile`, `show`/Session-Wechsel, `openSession`, `startNewSession`, `openDialog`) rufen vorher `leaving(...)` auf; ohne ungespeicherte Änderungen läuft alles synchron wie vorher.
- Fenster schließen: Der Hauptprozess hält `close` an und fragt die Oberfläche (`leave.ts`). Wechseln der Umgebung geht über denselben Weg: Das neue Fenster öffnet sich zuerst, das alte fragt dann. Bei „Abbrechen“ bleiben beide offen (so notiert in Spezifikation 8.2).
- Cmd+Q / Mehrere Dateien (Entscheidung): Die App fragt je Datei einzeln, Fenster für Fenster. Gespeichert wird erst, wenn alle entschieden sind. Bei Cmd+Q kommt diese Rückfrage vor der zu den laufenden Sessions (9.7); ein Abbrechen in einer von beiden beendet nichts. Notiert in 8.2 und 9.7.
- „Ziehen einer Session oder Datei in diese Hälfte“: Das Ziehen belegt immer nur die freie Hälfte und ersetzt nie eine geöffnete Datei; es gibt dort nichts zu verlieren und darum keine Rückfrage.
- Zieht eine Datei von selbst in die andere Hälfte um (die erste schließt), behält sie ihre Änderungen ohne Rückfrage (`editing.carry`).
- E2E geprüft: Esc (Abbrechen, Esc im Dialog, Verwerfen, Speichern), ◀ Raster, andere Datei aus dem Explorer, ✕, „Neue Session“, Fenster schließen, Cmd+Q (nur Abbrechen: ein Zustimmen beendete die Suite), Wechsel der Umgebung. Nicht einzeln geprüft, aber über denselben Weg: Cmd+P (läuft über `showFile`), Session-Wechsel in der Leiste.
- Ein Speicherfehler nach „Speichern“ im Dialog hält die Datei offen und zeigt die Meldung (Modelltest); im E2E nur über den Fall mit automatischem Speichern.
- E2E ergänzt (2026-12-04): „fragt bei Cmd+P und beim Session-Wechsel in der Leiste“ prüft beide Wege mit „Abbrechen“ und „Verwerfen“.

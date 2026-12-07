# 14: Automatisch speichern

**Früher:** `session-app/55`

**What to build:** Zusätzlich zum Speichern von Hand mit Cmd+S gibt es „Automatisch speichern“. Ist es an, speichert die App eine bearbeitete Datei von selbst, kurz nachdem man aufgehört hat zu tippen, und auch beim Verlassen der Datei. Man muss also nichts drücken. Der `*` in der Kopfzeile zeigt weiter an, dass ein Stand noch nicht gespeichert ist, und verschwindet nach dem automatischen Speichern. Bezug: [Spezifikation](../../sessions/specs/session-app.md) Abschnitt 8.2, [Ticket 52](11-textdatei-direkt-bearbeiten.md).

**Blocked by:** 11 (Textdatei direkt in der Vorschau bearbeiten und speichern), 12 (Ungespeicherte Änderungen nicht verlieren), 13 (Datei ändert sich außerhalb, während sie offen ist)

**Status:** resolved

- [x] „Automatisch speichern“ lässt sich an- und ausschalten (etwa im App-Menü). Der Schalter gilt für die ganze App, nicht je Umgebung. Die Wahl bleibt über einen Neustart der App erhalten. Standard ist aus, damit eine laufende Session keine halbfertigen Stände sieht
- [x] Wenn es an ist, speichert die App etwa 1 Sekunde nach der letzten Eingabe. Während man tippt, speichert sie nicht laufend
- [x] Beim Verlassen der Datei speichert die App sofort und fragt nicht nach. Das gilt für alle Wege aus Ticket 53: Esc, „◀ Raster“, eine andere Datei, das Schließen der Hälfte, das Wechseln der Umgebung, das Schließen des Fensters und Cmd+Q
- [x] Schlägt das automatische Speichern fehl, erscheint eine Meldung und der `*` bleibt. Beim Verlassen kommt dann doch die Rückfrage aus Ticket 53, damit nichts verloren geht
- [x] Der `*` erscheint beim Tippen und verschwindet nach dem automatischen Speichern. Cmd+S speichert weiterhin sofort
- [x] Hat sich die Datei außerhalb geändert, während eigene Änderungen offen sind (Ticket 54), überschreibt das automatische Speichern sie nicht still. Es pausiert, bis man im Hinweis gewählt hat
- [x] Die eigene automatische Speicherung löst keinen Hinweis „außerhalb geändert“ aus
- [x] Spezifikation (8.2, gegebenenfalls 10) und `docs/user-flows.md` nennen den Schalter und seine Regeln
- [x] Unit-Test für den Zeitpunkt des Speicherns (Pause nach der letzten Eingabe, kein Speichern bei Konflikt). E2E-Test: Schalter an, tippen, warten, Inhalt auf der Platte stimmt und `*` ist weg. Beim Verlassen kommt keine Rückfrage

- Der Schalter ist „Datei › Automatisch speichern“ (Menü, Häkchen), gespeichert in `settings.json` im Datenordner der App und per Kanal an alle Fenster gemeldet. Das E2E prüft den Inhalt der Datei; ein echter Neustart der App wurde nicht geprüft.
- Zeitpunkt: `preview/auto-saver.ts` (Unit-getestet): eine Sekunde nach der letzten Eingabe, nicht währenddessen, nicht bei ausstehender Entscheidung zu einer Änderung von außen. Das automatische Speichern fragt nie nach: Findet es die Datei geändert, setzt es den Hinweis aus Ticket 54 und pausiert. „Meine Fassung behalten“ lässt es danach speichern.
- Beim Verlassen speichert die Rückfrage-Logik zuerst still. Gelingt das nicht (Fehler oder Konflikt), kommt die Rückfrage aus Ticket 53.
- Nach einem Fehler versucht die App es erst bei der nächsten Eingabe wieder, nicht in einer Schleife.
- Cmd+S speichert weiter sofort und bricht die laufende Frist ab.
- E2E: Schalter und `settings.json`, Speichern nach der Pause, sofort beim Verlassen ohne Rückfrage, Pause bei Konflikt, Fehler mit Rückfrage beim Verlassen.

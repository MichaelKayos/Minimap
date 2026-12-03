# 55: Automatisch speichern

**What to build:** Zusätzlich zum Speichern von Hand mit Cmd+S gibt es „Automatisch speichern“. Ist es an, speichert die App eine bearbeitete Datei von selbst, kurz nachdem man aufgehört hat zu tippen, und auch beim Verlassen der Datei. Man muss also nichts drücken. Der `*` in der Kopfzeile zeigt weiter an, dass ein Stand noch nicht gespeichert ist, und verschwindet nach dem automatischen Speichern. Bezug: [Spezifikation](../spec.md) Abschnitt 8.2, [Ticket 52](52-textdatei-direkt-bearbeiten.md).

**Blocked by:** 52 (Textdatei direkt in der Vorschau bearbeiten und speichern), 53 (Ungespeicherte Änderungen nicht verlieren), 54 (Datei ändert sich außerhalb, während sie offen ist)

**Status:** ready-for-agent

- [ ] „Automatisch speichern“ lässt sich an- und ausschalten (etwa im App-Menü). Der Schalter gilt für die ganze App, nicht je Umgebung. Die Wahl bleibt über einen Neustart der App erhalten. Standard ist aus, damit eine laufende Session keine halbfertigen Stände sieht
- [ ] Wenn es an ist, speichert die App etwa 1 Sekunde nach der letzten Eingabe. Während man tippt, speichert sie nicht laufend
- [ ] Beim Verlassen der Datei speichert die App sofort und fragt nicht nach. Das gilt für alle Wege aus Ticket 53: Esc, „◀ Raster“, eine andere Datei, das Schließen der Hälfte, das Wechseln der Umgebung, das Schließen des Fensters und Cmd+Q
- [ ] Schlägt das automatische Speichern fehl, erscheint eine Meldung und der `*` bleibt. Beim Verlassen kommt dann doch die Rückfrage aus Ticket 53, damit nichts verloren geht
- [ ] Der `*` erscheint beim Tippen und verschwindet nach dem automatischen Speichern. Cmd+S speichert weiterhin sofort
- [ ] Hat sich die Datei außerhalb geändert, während eigene Änderungen offen sind (Ticket 54), überschreibt das automatische Speichern sie nicht still. Es pausiert, bis man im Hinweis gewählt hat
- [ ] Die eigene automatische Speicherung löst keinen Hinweis „außerhalb geändert“ aus
- [ ] Spezifikation (8.2, gegebenenfalls 10) und `docs/user-flows.md` nennen den Schalter und seine Regeln
- [ ] Unit-Test für den Zeitpunkt des Speicherns (Pause nach der letzten Eingabe, kein Speichern bei Konflikt). E2E-Test: Schalter an, tippen, warten, Inhalt auf der Platte stimmt und `*` ist weg. Beim Verlassen kommt keine Rückfrage

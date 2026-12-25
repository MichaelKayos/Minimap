# 19: Schnellaktionen und Kontextmenü

**What to build:** Karten, Rahmen und Kanten erhalten eine kontextbezogene Symbolleiste direkt an der Auswahl. Rechtsklick und Auslassungspunkte öffnen dasselbe Menü.

**Type:** task

**Blocked by:** 18

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 7, 18, 23, 26, 32, 40.

Pull Request: [Kachelaktionen, Vorlagen ordnen und Bedienung im Editor](../../whiteboards/specs/bibliothek-und-editor.md)

## Abnahmekriterien

- [ ] Das Kontextmenü der freien Fläche bietet nur Einfügeaktionen. Die Mausposition bestimmt den Einfügeort. Klick außerhalb und Escape schließen ohne Änderung, auch innerhalb der Zeichenfläche.
  - Prüfung: standard · Einfügen am Mauspunkt; Klick außerhalb und Escape lassen die Datei gleich · manual
- [ ] Die Leiste folgt beim Zoomen und Verschieben der Auswahl. Sie bleibt im Fenster, weicht am Rand aus und verdeckt weder das aktive Element noch seine Anschlüsse.
  - Prüfung: standard · Leiste an allen vier Rändern und bei Zoom im Fenster, Anschlüsse frei · manual
- [ ] Textkarte, Haftnotiz und Form sind ineinander umwandelbar. Text, Farbe, Position und Verbindungen bleiben erhalten. Die Umwandlung ist rückgängig zu machen.
  - Prüfung: review · Hin und zurück umgewandelt: Text, Farbe, Position und Kanten gleich; ein Rückgängig genügt · manual
- [ ] Die Typ- und Formmenüs der Iconleiste sind einspaltige Listen mit kleinen Umrissen, Namen und aktueller Auswahl. Das Menü öffnet beim Auslöser und weicht an Fensterrändern aus.
  - Prüfung: standard · Einspaltige Listen mit Umriss, Name und aktueller Wahl; am Fensterrand ganz sichtbar · manual
- [ ] Kanten bieten Beziehung, Beschriftung, Richtung, Verlauf, Linienart, Farbe und Entfernen. Klick und Anlegen öffnen keinen Inspektor.
  - Prüfung: standard · Alle Einträge an der Kante, Beziehung deaktiviert; Inspektor bleibt zu · manual
- [ ] Das Kontextmenü ist auch über Umschalt+F10 erreichbar. „Details öffnen“ und bei Sessionkarten „Session öffnen“ öffnen die rechte Leiste. Der Chat-Einstieg wird in 31 ergänzt. Escape gibt den Fokus zurück.
  - Prüfung: standard · Umschalt+F10 öffnet das Menü; Details und Session öffnen rechts; Fokus kehrt zurück · manual
- [ ] Ein Rechtsklick beim Texteingeben erhält das native Textmenü. Aktionen auf Referenzen verändern ihre Quellen nicht ungefragt.
  - Prüfung: standard · Natives Menü im Textfeld; Quelldateien nach jeder Aktion unverändert · manual

## Comments

[Karte](../../whiteboards/prototype/bibliothek/clickdummy.html#bedienung) · [Verbindung](../../whiteboards/prototype/bibliothek/clickdummy.html#relations)

15.12.2026 · Übergabe an den Autopilot. Schnellleiste und Kontextmenü.

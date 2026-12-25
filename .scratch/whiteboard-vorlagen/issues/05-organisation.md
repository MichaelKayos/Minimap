# 05: Vorlagen organisieren

**What to build:** Statische und erweiterte Vorlagen in eigenen Gruppen verwalten. Kategorie und Labels über die Kachel oder das Kontextmenü zuordnen.

**Type:** task

**Blocked by:** 01, whiteboards/08

**Status:** ready-for-agent

Plan: [whiteboard-vorlagen/spec.md](../spec.md), Entscheidungen 2, 5, 7, 10.

Pull Request: [Kachelaktionen, Vorlagen ordnen und Bedienung im Editor](../../whiteboards/specs/bibliothek-und-editor.md)

## Abnahmekriterien

- [ ] Vorlagengruppen sind von Whiteboard-Gruppen getrennt. Erstellen, Umbenennen und Auflösen sind auch für leere Gruppen möglich.
  - Prüfung: standard · Vorlagengruppe erscheint nicht bei den Boards und umgekehrt; leere Gruppe umbenannt und aufgelöst · manual
- [ ] Die Seitenleiste verwendet dieselben Pfeile und denselben Sammelschalter wie die Whiteboard-Gruppen. Tastatur und Maus funktionieren. Beim Zuklappen bleibt der aktive Filter erhalten.
  - Prüfung: standard · Pfeile und Sammelschalter mit Maus und Tastatur; Filter nach dem Zuklappen gleich · manual
- [ ] Beim Auflösen bleiben Vorlagen unter „Ohne Gruppe“ erhalten. Die Vorlage, ihr Arbeitsablauf und bestehende Boards bleiben unverändert.
  - Prüfung: review · Dateien der Vorlage und bestehender Boards nach dem Auflösen Byte für Byte gleich · manual
- [ ] Kategorie und Labels können neu vergeben, wiederverwendet und entfernt werden. Abweichende Großschreibung und Leerraum erzeugen keine doppelten Labels.
  - Prüfung: standard · „ Retro “ und „retro“ ergeben ein Label; Entfernen löscht es an der Vorlage · manual
- [ ] Der normale Erstellungsdialog bleibt ohne Pflichtangaben zur Organisation. Persönlicher und Projektbereich führen getrennte Bestände.
  - Prüfung: standard · Board ohne Angaben zur Organisation erstellt; Gruppen des anderen Bereichs unsichtbar · manual
- [ ] Eine Vorlage gehört höchstens einer Vorlagengruppe und einer Kategorie an.
  - Prüfung: standard · Neue Zuordnung ersetzt die alte, auch bei von Hand geändertem Index · manual

## Comments

[Vorlage organisieren](../../whiteboards/prototype/bibliothek/clickdummy.html#organisieren)

15.12.2026 · Übergabe an den Autopilot. Getrennte Gruppen, Kategorie und Labels.

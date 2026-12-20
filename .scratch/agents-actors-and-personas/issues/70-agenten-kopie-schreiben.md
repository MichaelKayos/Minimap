# 70: Agenten-Dateien auf Klick schreiben, aktualisieren und entfernen

**What to build:** Der Hauptprozess zeigt je Agent und Ziel den Zustand und den Diff und schreibt, aktualisiert oder entfernt erst nach Bestätigung, gegen den gelesenen Stand.

**Type:** feature

**Blocked by:** 69

**Status:** needs-info — ADR 0041 erst beschließen

[Spec](../specs/agenten-nach-aussen.md) · [ADR 0041](../../../docs/adr/0041-eigene-agenten-dateien-fuer-minimap-agenten.md)

## Abnahmekriterien

- [ ] Vertrag mit Stand je Agent und Ziel samt Diff, und Schreiben nach Bestätigung (Muster `mcp-project.*`, ADR 0028); die Umgebung ist die des Fensters.
- [ ] Anlegen überschreibt nie (`expect: 'absent'`); Aktualisieren und Entfernen nur mit Marker und gegen den gezeigten Stand (`changed`).
- [ ] Entfernen löscht nur die Datei, leere Ordner bleiben.
- [ ] Nichts geschieht beim Öffnen, beim Start oder beim Speichern eines Profils (Test).
- [ ] Die Sperrliste der Erweiterungs-API gilt weiter: Erweiterungen schreiben diese Dateien nicht.

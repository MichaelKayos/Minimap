# 71: Agenten nach außen in Profil und Einstellungen › Ordner

**What to build:** Im Profil eines Agenten ein Abschnitt „Für Agenten-Werkzeuge“ mit je Ziel Datei, Zustand als Wort und Knopf; in Einstellungen › Ordner eine Zeile je Agent.

**Type:** feature

**Blocked by:** 70

**Status:** needs-info — Clickdummy zuerst, offene Fragen 1 und 5

[Spec](../specs/agenten-nach-aussen.md) · [ADR 0041](../../../docs/adr/0041-eigene-agenten-dateien-fuer-minimap-agenten.md)

## Abnahmekriterien

- [ ] Clickdummy mit dem Skill `ui-clickdummy`, im Ausschnitt (Profil und Abschnitt Ordner), abgenommen.
- [ ] Zustand immer als Wort; Knöpfe „Für Agenten-Werkzeuge speichern …“, „Aktualisieren …“, „Entfernen …“ öffnen erst den Diff.
- [ ] Texte nur aus dem Katalog, deutsch und englisch, ohne erklärende Hinweissätze.
- [ ] Filter der Einstellungen findet die Zeilen.

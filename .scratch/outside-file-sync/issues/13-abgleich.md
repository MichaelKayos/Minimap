# 13: Änderungen auf beiden Seiten erkennen

**What to build:** Quelle und Ziel mit dem letzten erfolgreichen Stand pro Datei vergleichen.

**Type:** task

**Blocked by:** 12

**Status:** needs-triage

[Ausbaustufe 1.1](../specs/import-plan.md) · [Spezifikation](../specs/import.md)

## Abnahmekriterien

- [ ] Tests unterscheiden neu, unverändert, nur extern geändert, lokal geändert oder gelöscht, beidseitig geändert und extern entfernt. Größe und Änderungszeit werden bei Bedarf durch Inhaltsvergleich ergänzt.
- [ ] Eindeutige Verschiebungen und Umbenennungen werden erkannt. Bei mehreren gleichen Kandidaten wird keine Zuordnung geraten. Automatisch umbenannte Importziele bleiben zugeordnet.
- [ ] Unvollständige Scans und neue Ausschlüsse zählen nicht als Löschung. Ein zweiter Abgleich nach erfolgreicher Übernahme ist leer.

## Comments

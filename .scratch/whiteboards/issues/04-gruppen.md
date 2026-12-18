# 04: Gruppen verwalten

**What to build:** Gruppen und Untergruppen im Baum erstellen, verschieben, umbenennen, Boards zuordnen und Gruppen auflösen.

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

Plan: [whiteboards/spec.md](../spec.md), Entscheidungen 5, 6, 9, 13, 14.

## Abnahmekriterien

- [ ] Gruppenbaum und Zuordnungen im Projekt sind nach einem Git-Abgleich auch in einem zweiten Profil sichtbar.
- [ ] Untergruppen sind über mehrere Ebenen anlegbar, aufklappbar und am vollständigen Pfad erkennbar.
- [ ] Beim Verschieben bleiben Untergruppen und ihre Priorisierungen erhalten. Eigene Nachfahren sind als Ziel ausgeschlossen.
- [ ] Auch leere Gruppen sind in der Seitenleiste erreichbar.
- [ ] Umbenennen erhält die Reihenfolge und Anheftungen der Gruppe. Gruppenwechsel und Auflösen lassen die Priorisierung in „Alle Whiteboards“ unverändert.
- [ ] Auflösen erhält alle Boards und Dateien.
- [ ] Bei Auflösung rücken Kinder zum Elternknoten. Direkt zugeordnete Boards bleiben unter „Ohne Gruppe“ erhalten. Zähler beziehen sich nur auf direkte Zuordnungen.

## Comments

[Clickdummy](../../whiteboards/prototype/bibliothek/clickdummy.html) · [Rundgang](../../whiteboards/prototype/bibliothek/README.md)

15.12.2026 · Übergabe an den Autopilot. Baum und Zuordnung ohne Änderung an Dateien.

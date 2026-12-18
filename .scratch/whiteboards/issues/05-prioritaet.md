# 05: Anheften und manuell sortieren

**What to build:** Boards je Gruppe und in der Gesamtansicht unabhängig innerhalb der angehefteten und übrigen Kacheln umordnen.

**Type:** task

**Blocked by:** 04

**Status:** ready-for-agent

Plan: [whiteboards/spec.md](../spec.md), Entscheidungen 3, 5, 9, 12, 14.

## Abnahmekriterien

- [ ] Der sichtbare Pin auf der Kachel heftet ein Board mit einem Klick an oder löst es wieder. Auswahlzustand und zugänglicher Name ändern sich. Seitenleiste und Übersicht zeigen dieselbe Priorisierung der aktuellen Ansicht.
- [ ] Anheften und Sortieren ändern ausschließlich das lokale Profil. Ein zweites Profil und der Git-Arbeitsbaum bleiben unverändert.
- [ ] Anheften, Loslösen und Umordnen ändern nur die aktuelle Ansicht. Der Wechsel zwischen Gruppe und „Alle Whiteboards“ erhält beide Zustände.
- [ ] Ziehen und Tastaturaktionen erlauben dieselbe Reihenfolge.
- [ ] Loslösen, Filtern und erneutes Öffnen verlieren keine Boards oder gespeicherte Ordnung.
- [ ] Beim Gruppenwechsel startet das Board in der Zielgruppe ohne Pin. Anheftungen im Gesamtbestand bleiben erhalten.

## Comments

[Clickdummy](../../whiteboards/prototype/bibliothek/clickdummy.html) · [Rundgang](../../whiteboards/prototype/bibliothek/README.md)

15.12.2026 · Übergabe an den Autopilot. Lokale Reihenfolge und Pins je Ansicht.

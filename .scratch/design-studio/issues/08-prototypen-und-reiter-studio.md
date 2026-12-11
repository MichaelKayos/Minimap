# 08: Prototypen erkennen, festhalten und im Reiter „Studio“ zeigen

**What to build:** Prototypen als `.minimap/studio/prototypes/<id>.json`, Erkennung der Clickdummies, Reiter „Studio“ und die Zuordnung oder den Start ihrer Session (Q7, Q8, Q17).

**Type:** task

**Blocked by:** 02, 07

**Status:** needs-triage

Bezug: [Spec](../spec.md), [Konzept](../specs/design-studio.md)

## Abnahmekriterien

- [ ] Clickdummies unter `.scratch/<bereich>/prototype/<thema>/clickdummy.html` erscheinen als „nicht eingerichtet“; erstes Öffnen legt den Prototyp an.
- [ ] „Dev-URL hinzufügen“ legt einen Prototyp mit lokaler URL an.
- [ ] Ein Prototyp ohne Session bekommt eine zugeordnet (vorbelegt aus `sessions:` des Bereichs) oder startet eine über „Neue Session“ mit vorbelegtem Startauftrag.
- [ ] „Prototyp erstellen“ startet eine Session ohne Quelle.
- [ ] Reiter zeigt Name, Quelle, Session und offene Rückmeldungen; DE/EN aus dem Katalog.
- [ ] „Im Studio öffnen“ im Explorer und am Board.

## Comments

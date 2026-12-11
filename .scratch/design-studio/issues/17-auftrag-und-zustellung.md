# 17: Auftrag erstellen und an die Session zustellen

**What to build:** Ausgewählte Rückmeldungen als `.minimap/studio/handoffs/<id>.md` einfrieren, die Studio-Warteschlange (N5) und die Zustellung an eine Terminal-Session: kurzen Verweis ins Terminal tippen (Q10, N1). Die Zustellung im Agenten-Chat ist Ticket 23.

**Type:** task

**Blocked by:** 15, 16

**Status:** needs-triage

Bezug: [Spec](../spec.md), [Konzept](../specs/design-studio.md)

## Abnahmekriterien

- [ ] Vorschau über der Liste zeigt Session, Anweisung, Revisionen und Belege vor dem Senden; kein eigener Dialog (N2).
- [ ] Session *frei*: Verweis-Prompt wird getippt und mit Enter gesendet; Zustellung „Gesendet“ (N10).
- [ ] Session *läuft* oder *braucht dich*: Auftrag steht als „Wartet“ und geht raus, sobald sie *frei* ist; „Zurückhalten“ bricht ab. Höchstens ein wartender Auftrag je Session; nach Neustart „Zurückgehalten“, nie automatisch gesendet (N5).
- [ ] Beendete oder anderswo laufende Session: „Fortsetzen und senden“ nach `nextAccess`.
- [ ] Doppelklick erzeugt genau einen Auftrag; nie zwei schreibende Prozesse.

## Comments

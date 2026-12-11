# 17: Auftrag erstellen und an die Session zustellen

**What to build:** Ausgewählte Rückmeldungen als `.minimap/studio/handoffs/<id>.md` einfrieren und einen kurzen Verweis ins Terminal der Session tippen (Q10).

**Type:** task

**Blocked by:** 15, 16

**Status:** needs-triage

Bezug: [Spec](../spec.md), [Konzept](../specs/design-studio.md)

## Abnahmekriterien

- [ ] Vorschau zeigt Session, Anweisung, Revisionen und Belege vor dem Senden.
- [ ] Session *frei*: Verweis-Prompt wird getippt und mit Enter gesendet.
- [ ] Session *läuft* oder *braucht dich*: Auftrag steht als „Wartet“ und geht raus, sobald sie *frei* ist; „Zurückhalten“ bricht ab.
- [ ] Beendete oder anderswo laufende Session: „Fortsetzen und senden“ nach `nextAccess`.
- [ ] Doppelklick erzeugt genau einen Auftrag; nie zwei schreibende Prozesse.

## Comments

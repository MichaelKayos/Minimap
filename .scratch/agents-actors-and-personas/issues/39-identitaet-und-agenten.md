# 39: Actor, Rolle und ausführenden Agenten zuordnen

**What to build:** Wie verknüpfen wir eine stabile Agentenidentität mit vorhandenen Profilen, ohne Gespräche oder Rechte gleichnamiger Personen zu vermischen?

**Type:** grilling

**Status:** needs-info

[Entscheidungen](../spec.md) A1, I10–I12 · [Entwurf](../specs/akteure.md) · [Ausgangspunkt im Clickdummy](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#team)

## Versuch

Alex moderiert im Studio und prüft später eine Lösung. Jan übernimmt je nach Systemgrenze die Rolle eines Prüfers oder eines Mitarbeiters im Wareneingang.

## Abnahmekriterien

- [ ] Die Zuordnung von Person, Actor, Rolle, Agentenprofil und konkreter Ausführung ist für beide Beispiele skizziert.
- [ ] Anbieterwechsel, gleichnamige Profile und ein fehlendes Agentenprofil sind durchgespielt. Eine Rolle überträgt keine Freigabe.
- [ ] Ergebnis mit Gegenbeispiel und verbleibender Frage im Plan festhalten. Eine entschiedene Umsetzung erhält ein eigenes Bauticket.

## Comments

16.12.2026 · Aus der Produktstudio-Discovery übernommen. Die Entscheidung steht noch aus.

16.12.2026 · G1 legt die stabile Identität von Alex fest. Offen sind die Zuordnung bestehender Inbox-Profile, das Lösen einer Bindung und die Migration bei gleichnamigen Profilen. [Software-Design](../specs/agent-runtime.md) · [Vergleich](../research/agent-runtime/vergleich.md) · [Agents](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#agents)

- 2026-12-20: Wörter entschieden (agenten-zugriff Q1, Minimap-Agenten M9, [ADR 0034](../../../docs/adr/0034-agenten-api-nach-anwendungsfaellen.md)): Minimap-Agent als stabile Identität, Chat als sichtbares Gespräch, Session als Ausführung; Inbox-Profile gehen in Minimap-Agenten auf. Offen bleibt hier die Migration gleichnamiger Profile.

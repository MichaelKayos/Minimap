# 65: Abnahme des deklarativen Produktwegs

**What to build:** Gemeinsame Prüfung vor der Übertragung auf weitere Produktbereiche. Verwende die Markierungsregel und eine zweite belegte Fachentscheidung.

**Type:** review

**Plan:** [Zielarchitektur](../../../docs/adr/0041-deklarative-entscheidungen.md) · [Umsetzungsfolge](../specs/autopilot.md#deklarative-systeme) · [Untersuchung](../research/deklarative-systeme.md)

**Blocked by:** 57, 59, 61, 62, 63, 64

**Status:** ready-for-human

## Abnahmekriterien

- [ ] Vom Ticket über den Graphen bis zur aktiven Revision und zur Rücknahme sind alle Schritte nachvollziehbar.
  - Prüfung: critical · Die prüfende Person ordnet den aktiven Stand der ursprünglichen Anforderung zu · studio
- [ ] Ein unabhängiger Prüfer kann eine geänderte Entscheidung ohne Zugriff auf eine fremde Session reproduzieren.
  - Prüfung: critical · Ein zweites Profil reproduziert die Entscheidung anhand des freigegebenen Beispiels · studio
- [ ] Die gemessenen Änderungskosten und verbleibenden Ausnahmen sind dokumentiert. Die persönliche Freigabe ist getrennt von der CI.
  - Prüfung: review · Die Abnahme benennt Aufwand und verbleibende Ausnahmen für beide Regeln · studio

## Comments

22.12.2026 · Persönliche Abnahme nach den genannten Nachweisen.

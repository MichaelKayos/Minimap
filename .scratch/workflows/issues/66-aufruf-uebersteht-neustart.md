# 66: Aufruf eines Workflows übersteht Neustart und lange Dauer

**What to build:** Ein Lauf, der einen anderen Workflow aufruft, nimmt nach einem Neustart der App dessen Ergebnis samt Rückgabewerten an. Ein Aufruf endet nicht mehr nach einer Minute, wenn niemand eine Frist gesetzt hat.

**Type:** bug

**Status:** needs-triage

Herkunft: [Wertstrom](../../../docs/wertstrom/luecken.md) · Lücke 2 · Einstieg `createChildCalls` in `src/main/workflows/monitor/children.ts`, `timeoutMs` in `src/shared/workflows/service.ts`

## Was passiert

Ein Lauf, der einen anderen Workflow aufruft, nimmt nach einem Neustart der App dessen Ergebnis samt Rückgabewerten nicht an, und ohne eigene Frist endet der Aufruf nach einer Minute. Dasselbe geschieht ohne Neustart, sobald ein Schritt des Teillaufs kurz blockiert (belegter Ordner), scheitert oder abgelehnt wird: `finalOutcome` meldet „unbekannt“, obwohl der Teillauf nach „Wiederholen“ weiterläuft.

## Was passieren sollte

Der übergeordnete Lauf wartet weiter und übernimmt das Ergebnis des Teillaufs.

## Schritte zum Nachstellen

1. Workflow A mit einem Aufruf von B starten; B wartet auf einen Menschen.
2. App neu starten: A steht auf „Blockiert“.
3. B beenden, in A „Ausführung prüfen“ und als erledigt bestätigen: Die Rückgabewerte fehlen, eine Bedingung darauf blockiert.

## Abnahmekriterien

- [ ] Ein Test stellt den Neustart mit Rückgabewerten nach und besteht nach der Korrektur.
  - Prüfung: critical · Test des Monitors mit neuem Monitor auf denselben Daten · manual
- [ ] Endete der Teillauf, während die App zu war oder A blockiert ist, übernimmt A sein belegtes Ergebnis.
  - Prüfung: critical · Test des Monitors · manual
- [ ] Blockiert ein Schritt des Teillaufs und wird wiederholt, wartet A weiter und übernimmt das Ergebnis.
  - Prüfung: critical · Test des Monitors mit blockiertem und wiederholtem Schritt · manual
- [ ] Ein Aufruf ohne Frist läuft unbegrenzt; eine gesetzte Frist gilt weiter.
  - Prüfung: standard · Unit-Test der Fristen · manual
- [ ] Die Schritte zum Nachstellen zeigen den Fehler nicht mehr.
  - Prüfung: standard · Lauf in der App · manual

## Comments

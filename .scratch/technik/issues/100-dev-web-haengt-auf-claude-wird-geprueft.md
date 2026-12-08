# 100: `dev:web` bleibt bei „Claude Code wird geprüft“ stehen

**What to build:** Die Beispieldaten für `npm run dev:web` beantworten den Kanal `app.check-claude`, den es im Vertrag seit `468a75e` nicht mehr gibt. `app.claudeStatus()` ergibt dort `undefined`, und jeder Start einer Session bleibt gesperrt.

**Type:** bug

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 3.6. Plan: [Fundament](../specs/fundament.md), Welle 0.

## Was passiert

Die Beispieldaten für `npm run dev:web` beantworten den Kanal `app.check-claude`, den es im Vertrag seit `468a75e` nicht mehr gibt. `app.claudeStatus()` ergibt dort `undefined`, und jeder Start einer Session bleibt gesperrt.

## Was passieren sollte

`dev:web` zeigt Claude Code als bereit, und der Rauchtest prüft das.

## Schritte zum Nachstellen

1. `npm run dev:web` starten.
2. „Neue Session“ bleibt gesperrt.

## Entwurf

- `tests/web/sample-data.ts:107` nennt `'app.check-claude'`; der Vertrag hat `app.claude-status` und `app.recheck-claude` (`src/shared/contract/app.ts:45-47`).
- Beispieldaten berichtigen. `tests/web/smoke.web.mjs` prüft zusätzlich, dass „Neue Session“ bedienbar ist.
- `stores/startup.ts:87,97` schützt einen nicht-nullbaren `ClaudeStatus` mit `if (status)`. Das deckt nur den Fake; mit dem berichtigten Fake entfernen.
- Der typisierte Fake-Transport, der so etwas ausschließt, ist ein eigenes Ticket.

## Abnahmekriterien

- [ ] Der Rauchtest `npm run test:web` stellt den Fehler nach und läuft nach der Behebung durch.
- [ ] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 3.6.

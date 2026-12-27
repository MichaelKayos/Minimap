---
stage: verify
---
# 06: Native Sessions in der Erweiterungs-API

**What to build:** Native Sessions (Claude über `claude -p --session-id`, Codex) in `sessions.list` und `sessions.status` der Erweiterungs-API aufnehmen, oder ausdrücklich entscheiden, dass sie dort fehlen. Heute meldet `session.*` sie mit `kind: 'native'` (02, 03), aber eine Erweiterung kann zu dieser Kennung nichts nachlesen: `routeExtensionApi.sessions` (`src/main/ipc/routes/extension-api.ts`) listet über `environmentList`, das Kennungen aus dem Register der nativen Sessions ausblendet; Codex-Sessions stehen dort gar nicht; `client.sessions.status` antwortet für sie `unknown`. Damit ist auch der Grund eines Fehlschlags (`lastRun.result.reason`), den `session.run-finished` nicht trägt, für Erweiterungen nicht lesbar.

**Type:** task

**Status:** ready-for-agent — Grilling am 18. Dezember 2026 beendet; der Bau steht in [07](07-native-sessions-in-der-erweiterungs-api-bauen.md)

Plan: [spec.md](../spec.md), Q6, Q11. Stellen heute: `src/main/ipc/routes/extension-api.ts` (`sessions`), `src/main/sessions/sessions.ts` (`environmentList`, `hiddenSessionIds`), `src/main/sessions/native-overview.ts`, `docs/erweiterungs-api.md` (Bereich `sessions`).

## Abnahmekriterien

- [x] Ein Grilling klärt, ob `sessions.list` und `sessions.status` native Sessions führen, mit welchem `status` (Wörter wie in `session.*`), ob ein Feld wie `kind` oder `provider` dazukommt und ob der Grund eines Fehlschlags lesbar wird (als Wort aus einer geschlossenen Menge, ADR 0027), und was das für die Rechte der Erweiterungen heißt.
  - Prüfung: review · Jede Entscheidung als Q-Nummer mit Grund in `spec.md` · manual
  - Beleg: Q12 (Aufnahme), Q13 (Status), Q14 (`kind`, `provider`), Q15 (`lastRun` mit Grund als Wort), Q16 (Rechte), Q17 (Titel, Archiv), Q18 (Beleg) in `spec.md`; vom Nutzer mit „alle ok“ angenommen.
- [x] Je Entscheidung ein Ticket in diesem Bereich mit Kriterien und Prüfung; die Doku (`docs/erweiterungs-api.md`, `docs/ereignisse.md`, `docs/breaking-changes.md`) nennt den Stand.
  - Prüfung: standard · Tickets im Format von `docs/agents/issue-tracker.md` · manual
  - Beleg: Ein Ticket für alle Entscheidungen, weil sie eine Antwort und einen Vertrag betreffen: [07](07-native-sessions-in-der-erweiterungs-api-bauen.md). Die Doku ändert 07, dort als Kriterium.

## Comments

---
stage: verify
---

# 57: Grund einer nicht gesendeten Autopilot-Antwort überall zeigen

**What to build:** Geht die Antwort auf eine Rückfrage des Autopiloten nicht hinaus, sieht der Nutzer den Grund als Wort; bei freigegebenen Entscheidungen steht er auch dann, wenn die App den Zustand „wartet auf Entscheidung“ des Laufs verpasst hat.

**Type:** task

**Blocked by:** erweiterungen/40

**Status:** ready-for-agent

Folgeticket von 53, Kriterium 2 (Nutzerentscheidung 2026-12-23). Der erste Teil hängt an der offenen Entscheidung 5 in `erweiterungen/40`: Der Port der Rückfrage hat im Kern keinen Adapter. Fällt der Port dort weg, entfällt dieser Teil.

## Einstiegspunkte (Stand 8937986f4)

- `src/main/ports/autopilot-questions.ts`: `failure` am Lauf, geschrieben von `afterResume` in `src/main/agent-inbox/autopilot-questions.ts`, von niemandem gelesen
- `src/main/autopilot/deciding-sessions.ts`: `unsentDecisions`, je Session der letzte Lauf
- `src/renderer/src/autopilot/autopilot-view.ts`: `unsentWord`, `stuckCause`

## Abnahmekriterien

- [x] Mit einem Adapter für die Rückfrage: `too-large`, `flag-unknown` und die übrigen Gründe aus `failures.refusals` stehen dort, wo der Nutzer die Rückfrage beantwortet hat.
  - Prüfung: standard · Unit-Test je Grund · manual
  - Beleg: test · `InboxQuestionFailure.test.ts` „zeigt einen neuen Grund ohne neues Öffnen, vorher keinen“ grün in der CI · 08114607d
  - Beleg: test · `autopilot-questions-ways.test.ts` „nennt den Grund je Frage, wenn die Antwort sicher nicht hinausging“ grün in der CI · 08114607d
- [x] Ein Lauf, dessen Entscheidung zwischen zwei Blicken der App freigegeben wurde und nicht hinausging, zeigt seinen Grund.
  - Prüfung: standard · Unit-Test des Wächters ohne vorherigen Zustand „wartet auf Entscheidung“ · manual
  - Beleg: test · `watcher-questions.test.ts` „nennt den Grund einer Antwort oder Freigabe, die zwischen zwei Blicken nicht hinausging“ grün in der CI · 08114607d

## Comments

- 2026-12-23 (Nutzerentscheidung): wird in PR #348 gebaut.

- 2026-12-24 (PR #348, `08114607d`): `CI grün` (https://github.com/MichaelKayos/Minimap/actions/runs/51477096964), `npm run check:push` und `npm run quality:change` ohne Befund.

  Von Hand zu prüfen: der Text an einer Frage, deren Antwort nicht hinausging.

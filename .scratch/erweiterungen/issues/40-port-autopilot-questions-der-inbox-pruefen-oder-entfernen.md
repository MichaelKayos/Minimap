---
stage: backlog
---
# 40: Port autopilotQuestions der Inbox prüfen oder entfernen

**What to build:** Die Inbox hat einen Port `AutopilotQuestionRuns` (`src/main/ports/autopilot-questions.ts`) für Fragen aus Läufen des Autopiloten. Im Produkt füllt ihn kein Adapter; nur der E2E-Einstieg setzt einen Fake. Prüfen, ob der Port für einen geplanten Adapter gebraucht wird. Wenn nicht, den Port samt Fake, Glied in `core` und Verweisen entfernen. Folgeticket aus der Klärung Autopilot ([33](33-klaerung-autopilot-als-erweiterung.md), offene Frage 4 in [research/spike-33.md](../research/spike-33.md)).

**Type:** task

**Blocked by:** 27

**Status:** needs-triage

Plan: [spike-33](../research/spike-33.md) (Abschnitt „Rahmen (Gegenrichtung, F7)“, „Inbox → Autopilot“), [33](33-klaerung-autopilot-als-erweiterung.md) (Entscheidung 5), [27](27-pruef-domaene-des-workflows-von-der-inbox-loesen.md) (Prüf-Domäne des Workflows ohne Inbox), [spec.md](../spec.md) (Q11, Nachtrag 2026-12-20).

Nicht Teil des Laufs der Stufen 8 bis 11 (Stufe 12).

## Entscheidungen

1. Befund am Code (Commit `3121ff32e`):
   - Port `AutopilotQuestionRuns` in `src/main/ports/autopilot-questions.ts`, genutzt von `src/main/agent-inbox/autopilot-questions.ts`, `question-actions.ts`, `attention.ts`, `src/main/ipc/plugins/inbox/autopilot.ts`, `parts.ts`, `resume.ts` und `index.ts`.
   - `pluginPortsOn` (`src/main/app/host-parts.ts`) liefert nur `processMetrics`, `systemProcesses`, `inboxJournal`, `inboxHost` und `systemNotice`; `autopilotQuestions` nennt nur der Kommentar `src/main/app/app-parts.ts:87`.
   - Den Fake setzt nur der E2E-Einstieg: `tests/e2e/build/main.ts:16, 33` mit `tests/fakes/autopilot-questions.ts`.
   - `tests/lint/core-glieder.test.ts:54` erlaubt der Inbox das Glied `ports.autopilotQuestions`.
   - Der Autopilot selbst kennt die Fragen nicht: `git grep -n "AutopilotQuestionRuns\|questionId\|holding" -- src/main/autopilot src/shared/autopilot src/main/adapters` liefert nichts (spike-33).
2. Der Autopilot bleibt fester Kern (33, Entscheidung 5). Die Richtung Inbox → Autopilot, also optional → fest, ist erlaubt; das Ticket klärt nur, ob der Port gebraucht wird, nicht die Richtung.
3. Blocked by 27, weil 27 die Prüf-Domäne des Workflows von der Inbox löst und dieselben Dateien der Inbox (`question-actions.ts`, `attention.ts`, `resume.ts`) berührt.
4. Es gilt die Testregel der Spec (Abschnitt „Entscheidungen nach dem Review der Pläne“, Punkt 9 und Nachtrag 2026-12-20). Fällt der Port, fallen seine eigenen Tests mit ihm (`tests/unit/main/agent-inbox/autopilot-questions.test.ts`); jede geänderte oder entfernte `expect(`-Zeile in einer anderen Datei, die es auf `main` gibt, nennt der Kommentar zeilengenau.
5. **Offen (Nutzer):** Wird der Port für einen geplanten Adapter gebraucht, etwa wenn ein Lauf des Autopiloten mit einer Frage anhält und die Inbox sie zeigt (always-on-agents)?
   - (a) Ja: Der Port bleibt; das Ticket nennt den geplanten Adapter mit Ticket und begründet den Fake im E2E-Einstieg im Kommentar.
   - (b) Nein: Port, Fake, Glied in `core` und Verweise werden entfernt.

## Abnahmekriterien

- [ ] Die Antwort auf Entscheidung 5 steht unter `## Entscheidungen`, mit Ticket des geplanten Adapters bei (a). Prüfweg: Review des Tickets.
- [ ] Bei (b): Kein Modul unter `src/` und `tests/` nennt den Port mehr. Prüfweg: `git grep -n "AutopilotQuestionRuns\|autopilotQuestions\|autopilot-questions" -- src tests` ohne Treffer, Ausgabe im Kommentar. Bei (a): Die Treffer sind dieselben wie in Entscheidung 1, und der Kommentar `app-parts.ts:87` nennt den geplanten Adapter.
- [ ] Bei (b): Das Glied `ports.autopilotQuestions` ist aus `ALLOWED` in `tests/lint/core-glieder.test.ts` entfernt. Prüfweg: `npx vitest run --project lint tests/lint/core-glieder.test.ts` grün.
- [ ] Der E2E-Fake `tests/fakes/autopilot-questions.ts` und sein Einsatz in `tests/e2e/build/main.ts` sind entfernt (b) oder im Kommentar begründet behalten (a). Prüfweg: Grep nach `fakeAutopilotQuestionRuns` in `tests/`; `node tests/e2e/run.mjs --affected` grün.
- [ ] Die drei Typprüfungen laufen ohne Fehler. Prüfweg: `npx tsc --noEmit -p tsconfig.node.json`, `npx vue-tsc --noEmit -p tsconfig.web.json` und `npx tsc --noEmit -p tests/e2e/tsconfig.e2e.json`, oder `npm run check:fast`.
- [ ] Die Testregel hält (Entscheidung 4). Prüfweg: `git diff main -U0 --diff-filter=M -- tests/ | grep -E '^-[^-].*\bexpect\('` ohne Treffer, außer den im Kommentar zeilengenau begründeten.
- [ ] `npm run quality:change` ohne neuen Befund.

## Comments

2026-12-20: Angelegt aus der Klärung Autopilot (33, offene Frage 4 der Notiz spike-33) nach der Entscheidung des Nutzers für Variante (c). Plan folgt, wenn 27 umgesetzt ist und die offene Frage beantwortet ist.

2026-12-21, Abgleich auf fa5c27469 (PR #289): nicht umgesetzt, nichts abgehakt, `stage` unverändert. Entscheidung 5 ist noch nicht vom Nutzer beantwortet. `git grep "AutopilotQuestionRuns\|autopilotQuestions\|autopilot-questions" -- src tests` liefert 25 Treffer, Port und E2E-Fake sind also unverändert da. Alle sieben Kriterien bleiben offen.

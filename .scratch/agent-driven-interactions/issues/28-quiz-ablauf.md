---
stage: verify
---

# 28: Lernmodus und Selbsttest anbieten

**What to build:** Baue Lernmodus und Selbsttest für die Grundtypen aus 27. Prüfe beide Abläufe mit dem Agentenwissen-Beispiel und lokaler Fehlerwiederholung.

**Type:** task

**Blocked by:** 13, 27

**Status:** needs-triage

Plan: [E2, Q81](../specs/entscheidungen.md) · [Auftrag 28](../specs/uebergabe.md#auftrag-28) · [Fachregeln](../specs/fuehrung.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Im Lernmodus erscheinen Hinweis, Erklärung und Beleg nach der passenden Aktion. Im Selbsttest bleiben Lösungen bis zur Abgabe verborgen.
- [x] Markieren, Zurück, Übersichtsprüfung und Fortsetzen erhalten Eingaben. Pflichtfehler sind der Aufgabe zugeordnet.
- [x] Ein E2E-Test spielt beide Modi und eine Fehlerwiederholung durch. Die Wiederholung nennt ihren eigenen Nenner und behält den Erstversuch.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `quiz-run-view.ts`/`quiz-run.ts` (Hinweis nur im Lernmodus, Prüfen im Selbsttest abgewiesen), `tests/unit/shared/interactions/quiz-run.test.ts` und `QuizBlock.test.ts`; 2 Markieren, Zurück, Übersicht und Fortsetzen in `quiz-run.test.ts` und `tests/unit/main/interaction-frame/quiz-runs.test.ts` (Neustart), Pflichtfehler unter `/tasks/<id>` mit `aria-describedby` in `QuizBlock.test.ts`; 3 E2E `tests/e2e/jobs/02-sehen-wo-ich-gebraucht-werde/quiz-ueben.e2e.mjs` spielt Lernmodus, Selbsttest und Wiederholung („1 von 1 Punkt“, „Wiederholung von Versuch 1“, Erstversuch bleibt im Verlauf). Review-Befund B33 (`retryOf`) behoben (`quiz-run.ts`, `quiz-run.test.ts`). `quiz-ueben` war im Lastlauf einmal rot und einzeln grün. Keine Kriterien offen. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.

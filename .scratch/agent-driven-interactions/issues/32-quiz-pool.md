---
stage: verify
---

# 32: Fragenpool und adaptive Übungen ergänzen

**What to build:** Ergänze reproduzierbare Aufgabenpools, adaptive Pfade, Zeitregeln und Neubewertung für die bereits verfügbaren Typen.

**Type:** task

**Blocked by:** 29, 39

**Status:** needs-triage

Plan: [E2, Q81](../specs/entscheidungen.md) · [Auftrag 32](../specs/uebergabe.md#auftrag-32) · [Fachregeln](../specs/fuehrung.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Der Autor kann Pools nach Lernziel und Schwierigkeitsgrad einschränken und die erreichbaren Pfade vorab prüfen.
- [x] Auswahl und Reihenfolge sind je Versuch reproduzierbar. Optionale Zeitgrenzen haben einen zugänglichen Verlängerungsweg.
- [x] Ein Widerspruch verlinkt Beleg und Frageversion. Eine Korrektur erstellt eine nachvollziehbare Neubewertung.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `quick/quiz-pool.ts` (`fitsPool` nach Lernziel und Schwierigkeit, `poolProblem` prüft erreichbare Pfade beim Anlegen), `tests/unit/shared/interactions/quiz-pool.test.ts`; die Vorabprüfung läuft beim `create_interaction`, ein eigenes Prüfwerkzeug gibt es nicht; 2 gesäter Zufall am Versuch (`quiz-run.ts`, `quiz-pool.test.ts` „derselbe Samen“), Verlängerung über Knopf auch nach Ablauf (`QuizTimer.vue`, `QuizPool.test.ts`); 3 Widerspruch mit `quizVersion`, `taskId` und Beleg, Neubewertung neben der ursprünglichen Bewertung (`quiz-objection.test.ts`, `quiz-regrade.test.ts`). Review-Befunde A1 (Aufgabe fehlte bei Zeitgrenze, jetzt `QuizBlock.test.ts` „neben der Zeit die Aufgabe“) und A18 (Pool zählt Aufgaben statt Gruppen) behoben. Keine Kriterien offen. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.

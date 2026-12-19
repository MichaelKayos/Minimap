# 27: Gemeinsames Schema für Bestätigung mit erneuter Prüfung

**What to build:** Ein Schema in `src/shared` für „Bestätigung gebunden an Ziel und Stand, vor der Wirkung neu prüfen“ mit einer reinen Prüfung `stillValid` und geschlossener Menge von Gründen, damit Workflows, Delegation und die Vorschläge der Draft-PRs dieselbe Regel nutzen.

**Type:** task

**Status:** needs-triage

[agent-harness/04](../../agent-harness/issues/04-gemeinsame-bausteine.md) (Baustein A) · [Ergebnis](../../agent-harness/research/bausteine/ergebnis.md), Abschnitte 1 A und 3 · `src/shared/workflows/effects.ts` · `src/main/workflows/policy/index.ts`

Entscheidung des Nutzers am 2026-12-19: je Empfehlung ein Folgeticket im zuständigen Bereich, keine PR-Kommentare. Die Recherche fand fünf Fassungen derselben Regel (Workflows im Code, #100, #75, #79, #111 im Code) mit drei Namen für den Stand (`revision`, `version`/`baseVersion`, Basisrevision) und drei Lebensdauern der Freigabe. Empfehlung: das vollständigste Muster der Workflows als gemeinsames Schema, Anwenden bleibt beim Besitzer des Ziels.

## Abnahmekriterien

- [ ] Ein Schema in `src/shared` (neben `src/shared/workflows/effects.ts`) beschreibt die Bestätigung: Ziel, Stand (ein Name: `revision`), Prüfsumme, Rechte, Ablauf. Es ist mit Valibot geschrieben, und die Workflows nutzen es statt ihrer eigenen Form.
  - Prüfung: standard · Unit-Test des Schemas · manual
- [ ] Eine reine Funktion `stillValid` prüft eine Bestätigung gegen den aktuellen Zustand des Ziels und liefert einen Grund aus geschlossener Menge: `stale`, `changed`, `denied`, `expired`. Die Gründe der Workflows (`target`, `budget`, `duplicate`) bleiben dort und sind vermerkt.
  - Prüfung: review · Unit-Test je Grund, Ergebnis ohne Ausnahme · manual
- [ ] Die Abweichungen der anderen Fassungen (#75 `conflict`, #111 Freigabe 8 h im Speicher, #100 Basisrevision, #79) sind in einer Tabelle dem gemeinsamen Schema zugeordnet; die offenen PRs können vor dem Bau darauf zeigen.
  - Prüfung: review · Tabelle im Ticket · manual

## Comments

# 13: Knappe Vorlage für eigene Setups

**What to build:** Eine eingebaute Vorlage nach dem Vorbild von FreeHand für erfahrene Nutzer, die ihr Setup selbst aufbauen und feinjustieren: wenige beschreibende Zeilen statt Regeln und Abläufe, keine vorgegebenen Schritte. Sie ist wählbar, nie die Standardvorlage.

**Type:** task

**Blocked by:** agent-harness/01

**Status:** ready-for-agent

[Spec](../spec.md) · [harness-evaluation/02](../../harness-evaluation/issues/02-vorlage-je-modellstufe.md) · [FreeHand-Recherche](../../agent-harness/research/freehand/uebernahme.md) · Story-Vorschlag STORY-05 der Recherche ITER-01

Idee des Product Owners vom 18. Dezember 2026. Die Recherche stützt „wählbar statt Standard“: Auf schwächeren Modellstufen hilft Vorgabe, auf starken nicht.

## Abnahmekriterien

- [x] Die Vorlage ist im Vorlagendialog wählbar und nie vorgewählt. Ihr Text steht im Katalog in Deutsch und Englisch.
  - Prüfung: standard · Unit-Test der Vorauswahl · manual
  - Beleg: test · tests/unit/shared/workflow/builtin-templates.test.ts (Vorlage „Knapp“, nie Vorgabe für alle 12 Einstiege), CI grün Lauf 50479528319 · 8bc19c839
- [x] Der Text beschreibt Umgebung, Ticket und Prüfbefehl und schreibt keinen Lösungsweg vor. Er enthält keine Budgeterinnerungen.
  - Prüfung: review · Text gegen FreeHands `prompt.md` gelesen · manual
  - Beleg: test · Texttest: drei Zeilen, keine Schritte, kein Budget, keine Befehle; Text gegen FreeHands Vorbild gelesen · 8bc19c839
- [ ] Eine Notiz im Ticket nennt das Ergebnis von harness-evaluation/02, sobald es vorliegt.
  - Prüfung: standard · Kommentar · manual

## Comments

2026-12-19 (Orchestrator): Gebaut als Vorlage `knapp` („Knapp“/„Concise“), angeboten an `ticket` und `bug-ticket`, nie Vorgabe. Commit 8bc19c839, gemergt in PR #115 (d553f5472), CI grün (Lauf 50479528319); 7ce4e092e hat den Text danach für claude zugelassen und die Tests aufgeteilt. Kriterium 3 bleibt offen, bis harness-evaluation/02 ein Ergebnis hat; darum noch nicht in der Prüfspalte. Nicht in `new-ticket`/`new-bug`/`feature-session`, weil der Text ein vorhandenes Ticket voraussetzt; nicht im Autopiloten.

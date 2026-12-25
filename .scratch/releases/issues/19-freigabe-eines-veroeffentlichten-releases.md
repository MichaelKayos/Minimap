# 19: Freigabe eines veröffentlichten Releases

**What to build:** Entscheiden, ob der Reiter „Freigabe“ eines veröffentlichten Releases den Stand vom Veröffentlichen festhält, wie es der Fortschritt seit D30 tut.

Plan: [Releases](../spec.md) · Entscheidungen D23, D29, D30; Festlegung 10

**Anforderungen:** A6, A10

**Type:** task

**Status:** needs-info — der Nutzer entscheidet

Heute kommt der Stand eines Kriteriums mit Ticket auch nach dem Veröffentlichen vom Ticket: Wird es wieder geöffnet, ändert sich „5 von 5 erfüllt“. Festhalten hieße, beim Veröffentlichen je Kriterium `done` in die Datei zu schreiben. Die Meldungen bleiben in jedem Fall lebendig, an ihnen wird ja gearbeitet.

## Abnahmekriterien

- [ ] Der Nutzer hat entschieden; die Entscheidung steht im Plan.
  - Prüfung: critical · Entscheidung mit Datum unter `## Comments` · manual
- [ ] Entscheidet er für Festhalten: „Veröffentlichen …“ schreibt den Stand je Kriterium mit in die Datei (im Diff zu sehen), und der Reiter liest danach nur die Datei.
  - Prüfung: standard · Unit-Test der Änderung beim Veröffentlichen, Komponententest mit wieder geöffnetem Ticket · manual
- [ ] `npm run check:fast`, `npm run quality:change` und die CI des Pull Requests sind grün.
  - Prüfung: standard · grüner CI-Lauf des Commits unter `## Comments` · manual

## Comments

- 2026-12-25 · Angelegt nach dem Merge von PR 284 aus den dort genannten Grenzen.

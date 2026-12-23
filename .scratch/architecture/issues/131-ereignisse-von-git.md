# 131: Ereignisse von Git

**What to build:** Die Erweiterung `git` meldet `git.*` aus ihren Wächtern, also auch Änderungen durch Agenten, Terminals und andere Programme: Branch gewechselt, HEAD bewegt, Zustand der Arbeitskopie und Stand zum Upstream geändert.

**Type:** task

**Blocked by:** 125, 130

**Status:** ready-for-agent

Plan: [Ereignisse je Erweiterung, Workflows und Git](../specs/ereignisse-workflows-git.md) (E3, Leitplanken), `src/main/git/branch-watch.ts`, `checkout-watch.ts`, `git-bar.ts`, ADR 0017.

## Entscheidungen

Vorschlag, bei der Triage zu bestätigen. Jede Nutzlast hat `environment` und `checkout` (die Arbeitskopie: Hauptordner oder Worktree, als Kennung).

- `git.branch-changed`: `from`, `to` (Branch-Namen; `''` für einen losgelösten HEAD).
- `git.head-moved`: `from`, `to` (Commit-Hashes), `branch`. Er kommt bei Commit, Reset, Merge, Rebase, Pull und Checkout auf demselben Branch. Eine Art (`commit`, `merge` …) gibt es nicht, weil der Wächter sie nicht sicher erkennt.
- `git.status-changed`: `state` (`clean`, `changes`, `conflict`, `operation` für laufendes Merge/Rebase). Nur beim Wechsel des Worts, nie je geänderter Datei.
- `git.upstream-changed`: `state` (`none`, `in-sync`, `ahead`, `behind`, `diverged`). Er kommt nach Fetch und Push durch wen auch immer, sobald die Abfrage aus ADR 0017 den Stand neu liest.
- Kein `git.commit-created` oder `git.pushed` aus den Schreibern der App: Das wäre eine zweite Quelle neben dem Wächter (eine Stelle je Ereignis). Die Ereignisse tragen kein Feld `run`; wer einen Lauf als Ursache erkennen will, gleicht `to` mit dem Laufjournal ab (129).
- Gebündelt wie `files.changed`: Mehrere Änderungen in 250 ms ergeben ein Ereignis je Art und Arbeitskopie.

## Abnahmekriterien

- [ ] Die bestätigten Ereignisse stehen in `events` der Erweiterung `git` und in `ORIGINS` mit genau einer Stelle je Ereignis.
  - Prüfung: standard · Lint-Test grün · manual
- [ ] Ein Commit, ein Branchwechsel und ein Merge-Konflikt, ausgeführt mit `git` im Terminal außerhalb der App, melden `git.head-moved`, `git.branch-changed` bzw. `git.status-changed` mit `conflict`, je einmal.
  - Prüfung: review · node-io-Test gegen ein echtes Repository in einem Temp-Ordner · manual
- [ ] Beim Start und beim Öffnen einer Umgebung kommt keine Meldung, erst bei der ersten Änderung danach.
  - Prüfung: standard · Unit-Test · manual
- [ ] Branch-Namen und Hashes haben eigene Schemas als Kennungen; der Lint-Test der Nutzlast lässt keinen freien Text zu.
  - Prüfung: standard · Lint-Test `ereignisse-des-kerns` mit den neuen Schemas · manual

## Comments

2026-12-19 (Orchestrator): Nutzerentscheidung vor implement-feature: Vorschläge in den Entscheidungen abgenommen, Status ready-for-agent; Blocker aus der parallelen Erweiterungs-Architektur gelockert (Bau auf main).

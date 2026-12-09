# 09: Reiter „Worktrees“ in der Seitenleiste

**What to build:** Ein dritter Reiter neben „Sessions“ und „Explorer“ listet jeden Worktree des Ordners mit Besitzer, Branch, Zustand und Sessions und öffnet ihn im Explorer oder Terminal.

**Type:** task

**Blocked by:** 08

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitt „Anzeige und Verwaltung“.

## Abnahmekriterien

- [ ] Reiter „Worktrees“ (_English_: Worktrees) mit der Anzahl.
- [ ] Je Worktree: Name, Besitzer, Branch, Basis, Zustand als Wort, seine Sessions (öffnen per Klick).
- [ ] Aktionen „Im Explorer öffnen“ und „Im Terminal öffnen“ (Shell im Worktree).
- [ ] Platz für „Zusammenführen …“ (Ticket 10) und „Aufräumen“ (Ticket 11).
- [ ] Klick auf einen Worktree öffnet die Worktree-Ansicht in der Arbeitsfläche (spec Q28): seine Sessions, Kopf mit Zustand, Besitzer, Branch und Basis, Aktionen, „Neue Session“ in diesem Worktree.
- [ ] Ohne Git zeigt der Reiter „Kein Git“ statt einer leeren Liste.
- [ ] Komponententests; e2e für das Öffnen einer Session aus dem Reiter.

## Comments

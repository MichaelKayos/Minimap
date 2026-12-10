---
stage: build
---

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
- [ ] Erste Zeile „Hauptordner · Branch“ mit der Zahl seiner Sessions, nicht mitgezählt, ohne Menü; Klick öffnet seine Ansicht (spec Q29).
- [ ] Aufbau je Worktree: Zustand · Besitzer, `Branch ← Basis`, höchstens zwei Sessions nach Dringlichkeit, „+n“ öffnet die Ansicht; feste Reihenfolge, neueste zuerst; Abschnitt „Zusammengeführt (n)“.
- [ ] Session-Zeilen wie im Session-Baum: Statuswort als Tooltip und zugänglicher Name (spec Q32).
- [ ] Menü ⋯ auch per Rechtsklick, mit „Pfad kopieren“ (Q30); Tastatur: eine Tab-Stelle, Pfeile, Pos1/Ende, Enter, Umschalt+F10.
- [ ] Ohne Git zeigt der Reiter „Kein Git“ statt einer leeren Liste.
- [ ] Komponententests; e2e für das Öffnen einer Session aus dem Reiter.

## Comments

**2026-12-10:** Gebaut in Welle 1 (Commits `5c844d96`..`6a527f12`), Prüfung am Ende. „Im Terminal öffnen“ bleibt gesperrt, bis es eine Shell in der App gibt (terminal/29, needs-triage). „Im Explorer öffnen“ öffnet den Dateimanager des Systems.

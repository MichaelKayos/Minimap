---
stage: verify
---

# 09: Reiter „Worktrees“ in der Seitenleiste

**What to build:** Ein dritter Reiter neben „Sessions“ und „Explorer“ listet jeden Worktree des Ordners mit Besitzer, Branch, Zustand und Sessions und öffnet ihn im Explorer oder Terminal.

**Type:** task

**Blocked by:** 08

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitt „Anzeige und Verwaltung“.

## Abnahmekriterien

- [x] Reiter „Worktrees“ (_English_: Worktrees) mit der Anzahl.
- [x] Je Worktree: Name, Besitzer, Branch, Basis, Zustand als Wort, seine Sessions (öffnen per Klick).
- [ ] Aktionen „Im Explorer öffnen“ und „Im Terminal öffnen“ (Shell im Worktree).
- [x] Platz für „Zusammenführen …“ (Ticket 10) und „Aufräumen“ (Ticket 11).
- [x] Klick auf einen Worktree öffnet die Worktree-Ansicht in der Arbeitsfläche (spec Q28): seine Sessions, Kopf mit Zustand, Besitzer, Branch und Basis, Aktionen, „Neue Session“ in diesem Worktree.
- [x] Erste Zeile „Hauptordner · Branch“ mit der Zahl seiner Sessions, nicht mitgezählt, ohne Menü; Klick öffnet seine Ansicht (spec Q29).
- [x] Aufbau je Worktree: Zustand · Besitzer, `Branch ← Basis`, höchstens zwei Sessions nach Dringlichkeit, „+n“ öffnet die Ansicht; feste Reihenfolge, neueste zuerst; Abschnitt „Zusammengeführt (n)“.
- [x] Session-Zeilen wie im Session-Baum: Statuswort als Tooltip und zugänglicher Name (spec Q32).
- [x] Menü ⋯ auch per Rechtsklick, mit „Pfad kopieren“ (Q30); Tastatur: eine Tab-Stelle, Pfeile, Pos1/Ende, Enter, Umschalt+F10.
- [x] Ohne Git zeigt der Reiter „Kein Git“ statt einer leeren Liste.
- [x] Komponententests; e2e für das Öffnen einer Session aus dem Reiter.

## Comments

**2026-12-10:** Gebaut in Welle 1 (Commits `5c844d96`..`6a527f12`), Prüfung am Ende. „Im Terminal öffnen“ bleibt gesperrt, bis es eine Shell in der App gibt (terminal/29, needs-triage). „Im Explorer öffnen“ öffnet den Dateimanager des Systems.

**2026-12-10:** Gebaut, geprüft und in die Prüfspalte. Ergebnisse am Ende (Stand `db023535`): E2E-Stufe fake 157/157 grün; `quality:change -- --base f98fcacf` ohne neuen Befund; Typprüfung, Lint, Build, Budget und `quality` grün. `npm test` unter Last mit 9 Ausfällen (Zeitlimits in Lint-Regeltests, `templates.test.ts`, `explorer/watch.test.ts`), alle 59 Tests der fünf Dateien allein grün. Review (Spec, Zusammenspiel, Standards) mit Fix-Runde; Durchgang Verbesserung und Politur.
Offen: „Im Terminal öffnen“ bleibt gesperrt, bis terminal/29 eine Shell im Fenster bringt.

**2026-12-11:** Nach dem Merge von PR 20 (`4360d4a6`, 85 Konflikte gelöst) neu geprüft auf `09d50fbd`: `npm run check` grün (7600 Tests, Budget 679 kB von 960 kB); `quality:change` gegen den PR-20-Branch ohne neuen Befund. E2E-Stufe fake 171 grün, 7 rot; dieselben 7 scheitern auf `4360d4a6` ohne dieses Feature (Zwischenablage in 01, 02, 10, 11, 12). Die Rastermessung in 05 stockt gelegentlich auch auf der Basis (Leerlauf im Hauptprozess, kein Code der App).

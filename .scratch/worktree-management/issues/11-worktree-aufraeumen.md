---
stage: verify
---

# 11: Worktree aufräumen

**What to build:** Ist ein Worktree zusammengeführt und sauber und läuft keine Session darin, bietet Minimap „Aufräumen“ an; nach einer Rückfrage entfernt sie Worktree und Branch.

**Type:** task

**Blocked by:** 09

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitt „Zusammenführen und Aufräumen“.

## Abnahmekriterien

- [x] „Aufräumen“ als Knopf im Reiter „Worktrees“ und in dessen Menü ⋯, nicht auf der Session-Karte (Q27), nur bei „zusammengeführt“, sauber und ohne laufende Session; keine Benachrichtigung, keine Nachfrage von selbst.
- [x] Die Rückfrage nennt die Sessions, die danach nicht mehr fortsetzbar sind, und die ignorierten Dateien, die verloren gehen (etwa `.env`).
- [x] Ausführung: Sperre lösen, `git worktree remove` ohne `--force`, dann `git branch -d`. Scheitert ein Schritt, bleibt alles stehen und der Grund steht da.
- [x] Ein Worktree mit ungespeicherter Arbeit oder nicht zusammengeführten Commits wird nie gelöscht; ist sein Ticket geschlossen, zeigt der Reiter den Zustand.
- [x] Sessions eines aufgeräumten Worktrees stehen danach unter „n beendet“, nur lesbar, mit dem Ort „Worktree entfernt“.
- [x] Bei „fehlt“ bietet das Menü „Eintrag entfernen …“ (spec Q30): Rückfrage nennt alle verwaisten Einträge und die Branches, die bleiben; dann `git worktree unlock` für die eigenen, `git worktree prune`. Kein Löschen von Branches.
- [x] Kein „Alle aufräumen“ (spec Q31).
- [x] Unit-Tests für die Bedingung des Angebots; e2e für Aufräumen mit dem Ersatzteil von `git`.

## Comments

**2026-12-10 (aus dem Review von 03):**

- `worktree remove` verweigert einen gesperrten Worktree, also vorher `unlock`. Verweigert `remove` danach (ungespeicherte oder neue Dateien), bleibt der Worktree entsperrt, und der Port hat kein `lock`: vor dem Entsperren prüfen, dass er sauber ist, oder `worktree lock` per ADR 0016 ergänzen.
- `branch -d` misst „zusammengeführt“ am HEAD oder Upstream des Hauptordners, nicht an der gespeicherten Basis.
- Ein nach 300 s abgebrochenes `worktree remove` beendet nur den Hauptprozess von `git`; Kindprozesse können `index.lock` halten.

**2026-12-10:** Gebaut in Welle 2 (Commits `4252cd76`..`e22ee6b9`), Prüfung am Ende. Neu im Port: `worktree lock` (erneut sperren, wenn `remove` verweigert). Aufräumen nur, wenn der Branch im HEAD des Hauptordners enthalten ist (wie `branch -d`).

**2026-12-10:** Gebaut, geprüft und in die Prüfspalte. Ergebnisse am Ende (Stand `db023535`): E2E-Stufe fake 157/157 grün; `quality:change -- --base f98fcacf` ohne neuen Befund; Typprüfung, Lint, Build, Budget und `quality` grün. `npm test` unter Last mit 9 Ausfällen (Zeitlimits in Lint-Regeltests, `templates.test.ts`, `explorer/watch.test.ts`), alle 59 Tests der fünf Dateien allein grün. Review (Spec, Zusammenspiel, Standards) mit Fix-Runde; Durchgang Verbesserung und Politur.
Hinweis: Der E2E-Fall deckt das Entsperren nicht mehr ab (fremde Sperren werden verweigert); Unit-Tests decken es.

**2026-12-11:** Nach dem Merge von PR 20 (`4360d4a6`, 85 Konflikte gelöst) neu geprüft auf `09d50fbd`: `npm run check` grün (7600 Tests, Budget 679 kB von 960 kB); `quality:change` gegen den PR-20-Branch ohne neuen Befund. E2E-Stufe fake 171 grün, 7 rot; dieselben 7 scheitern auf `4360d4a6` ohne dieses Feature (Zwischenablage in 01, 02, 10, 11, 12). Die Rastermessung in 05 stockt gelegentlich auch auf der Basis (Leerlauf im Hauptprozess, kein Code der App).

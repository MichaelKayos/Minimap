---
stage: verify
---

# 11: Branches wechseln, anlegen, löschen

**What to build:** Eine Branch-Liste in der Leiste wechselt, legt an und löscht Branches; bei störenden Änderungen bietet sie einen Stash an, Branches in Worktrees sind markiert.

**Type:** task

**Blocked by:** 10

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Der Branch-Name im Kopf der Leiste ist ein Knopf, der die Liste der Branches öffnet (I17).
- [x] Das Menü zeigt die lokalen Branches mit ✓, ↑↓ zum Upstream und Zeit; ganz oben „Remote-Branches“ mit Zahl (I18).
- [x] „Remote-Branches“ öffnet im Feld die Tabelle der Branches auf origin mit lokalem Branch, letztem Commit und Autor, „Auschecken“, „Löschen“ und „Fetch“ (I18, I19).
- [x] Mülleimer links vor dem Namen eines lokalen Branches im Menü, gesperrt für den ausgecheckten und für Branches in einem Worktree (I19).
- [x] „Löschen“ eines Remote-Branches fragt nach und führt `git push origin --delete` sichtbar aus; der Standard-Branch von origin ist gesperrt (I19).
- [x] Die Liste zeigt lokale Branches; einer, der in einem Worktree ausgecheckt ist, trägt „in Worktree <name>“ und ist nicht wählbar (I12).
- [x] Wechseln nutzt `switch`; stören offene Änderungen, fragt Minimap „Stashen & wechseln“ oder „Abbrechen“ (I24), beim Zurückwechseln bietet sie an, den Stash wieder anzuwenden (I11).
- [x] Arbeiten Sessions im Ordner, fragt Minimap vor dem Wechsel nach und nennt sie (I4).
- [x] „Neuer Branch“ legt vom aktuellen Commit an und wechselt dorthin.
- [x] „Löschen“ nutzt `branch -d`; hat der Branch nicht zusammengeführte Commits, bietet Minimap `branch -D` nach deutlicher Rückfrage an (I5).

Entscheidungen in [`../spec.md`](../spec.md).

## Comments
- 2026-12-13 (Orchestrator): gebaut in Welle 5 (`f32e87763`, `ed4a6d1de`, `b1447c2f5`), Prüfung am Ende.
- 2026-12-13 (Orchestrator): Gesamtprüfung grün (`npm run check`, `npm run quality:change -- --base f73fc47f2`: 0 Befunde; Review-Fix `5ee57ba6d`: sichtbare Branch-Fehler, `GitRemoteBranchesPane` bleibt bei geschlossener Leiste inkl. `GitRunBar` benutzbar). Verschoben nach `verify`.

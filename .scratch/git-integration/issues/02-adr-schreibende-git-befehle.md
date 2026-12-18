---
stage: verify
---

# 02: ADR: Minimap führt schreibende Git-Befehle aus

**What to build:** Ein neues ADR erlaubt die Git-Befehle für die Aktionen der Git-Leiste (I3–I15) mit Liste und Grund je Befehl; `PRODUCT.md` und die Verweise in ADR 0016 und 0017 werden angepasst.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `docs/adr/0022-…` nennt jeden schreibenden Befehl (vormerken, zurücknehmen, commit, amend, fetch, pull, push, `push -u`, `push --force-with-lease`, merge und rebase beim Pull samt `--abort`/`--continue`, switch, branch anlegen/`-d`/`-D`, verwerfen, stash) mit Grund.
- [x] Das ADR nennt `git push origin --delete` für das Löschen auf dem Remote (I19) und erlaubt `switch --track` beim Auschecken eines Remote-Branches (I25).
- [x] Das ADR nennt `push -u` (I14) und `switch --track` (I25) als einzige Änderungen an der Git-Konfiguration und schließt blankes `--force`, Fetch im Hintergrund und Aktionen in Worktrees aus (I5, I7, I12).
- [x] Das ADR legt fest, dass Befehle mit möglicher Abfrage (fetch, pull, push) sichtbar in node-pty laufen (I6) und kein Geheimnis gespeichert wird.
- [x] `PRODUCT.md` („Not in version 1“, „Built“) und die Folgen-Abschnitte von ADR 0016 und 0017 verweisen auf das neue ADR.

Entscheidungen in [`../spec.md`](../spec.md).

## Comments
- 2026-12-13: Gebaut in Welle 1 (Commit 660c7e0ee, ADR 0022), Prüfung am Ende des Laufs.
- 2026-12-13 (Orchestrator): Gesamtprüfung grün (`npm run check`, `npm run quality:change -- --base f73fc47f2`: 0 Befunde, E2E `47-git-leiste`: grün). Verschoben nach `verify`.

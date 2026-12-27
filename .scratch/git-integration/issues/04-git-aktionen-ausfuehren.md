---
stage: verify
---

# 04: Git-Aktionen ausführen

**What to build:** Der Port `GitCli` bekommt die Befehle aus dem ADR; Befehle mit möglicher Abfrage laufen sichtbar in node-pty, und Aktionen, die Dateien ändern, fragen vorher nach, wenn Sessions im Ordner arbeiten.

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `GitCli` bietet die Befehle aus ADR 0022 als benannte Befehle; das Lesen der Ausgaben liegt als reine Funktionen in `src/shared/git/` mit Aufzeichnungen unter `fixtures/git/`.
- [x] Fetch, Pull und Push laufen in node-pty; fragt Git etwas, klappt unter der Aktion ein Terminal auf (I6). Ohne Abfrage bleibt es zu.
- [x] Jede Aktion liefert ein Ergebnis mit `reason` aus einer geschlossenen Menge, kein geworfener Fehler; die Leiste zeigt den Grund als Wort.
- [x] Branch wechseln, Pull, Verwerfen und Stash fragen vorher nach, wenn Sessions im Hauptordner arbeiten, und nennen sie (I4); Vormerken, Commit, Fetch und Push fragen nicht.
- [x] Es läuft höchstens eine schreibende Aktion je Ordner zugleich; der Zustand der Leiste wird danach sofort neu gelesen.

Entscheidungen in [`../spec.md`](../spec.md).

## Comments

- 2026-12-13 (Bau, Welle 2): Schicht unter der Oberfläche gebaut. Port `GitCli` erweitert um `GitWriteCommands` (`src/main/ports/git-write.ts`), Argumente als reine Funktionen in `src/shared/git/action-args.ts` (`--literal-pathspecs`, Namen über `isSafeRefName`, kein führendes `+` in Refspecs, `switch --no-guess`, `switch -c --no-track`, Fortsetzen mit `-c core.editor=true`, Push immer mit `--porcelain`). Fetch, Pull, Push laufen über `HostPlatform.gitTerminal` in node-pty (`src/main/git/visible-git.ts`); wann das Terminal aufklappt, entscheidet `promptState` (`src/shared/git/git-prompt.ts`): bekannte Abfrage sofort, sonst angefangene Zeile nach 1,5 s Ruhe. Gründe: `GIT_ACTION_REASONS` in `src/shared/git/git-actions.ts`, gelesen aus Exit-Code, Porcelain und dem Checkout danach (`action-outcome.ts`), Wörter in `m().gitActions.reasons`. Eine Aktion je Ordner (`busy`), danach `refreshGitCheckout` für jedes Fenster des Ordners. Vertrag `gitActions` (`src/shared/contract/git-actions.ts`), Store `useGitActionsStore`. Offen für die Oberfläche (05–11): Terminal unter der Aktion zeigen, wenn `running.open` (Kriterium 2), Rückfrage mit `needsGuard` und `sessionsInFolder` stellen (Kriterium 4), Grund als Wort anzeigen.
- 2026-12-13 (Orchestrator): Gebaut in Welle 2 (Commits c1fdc30d7…1800dac9a), Prüfung am Ende. Offene Kriterien 2 (Terminal unter der Aktion) und 4 (Rückfrage bei Sessions) zeigt erst die Oberfläche: verdrahtet in 08 bzw. 06, 09, 10, 11.
- 2026-12-13 (Orchestrator): Kriterien 2 und 4 über 06, 08, 09, 10, 11 verdrahtet; Review-Fix für Fenster-Abbau (`cancelPage`/`dispose` bei laufenden PTYs, Commit `5ee57ba6d`). Gesamtprüfung grün (`npm run check`, `npm run quality:change -- --base f73fc47f2`: 0 Befunde). Verschoben nach `verify`.

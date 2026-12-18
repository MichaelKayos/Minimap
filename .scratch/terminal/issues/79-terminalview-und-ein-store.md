---
stage: verify
---
# 79: `TerminalView` und ein Store für alle Terminals

**What to build:** Eine Kernkomponente `TerminalView` übernimmt Aufbau von xterm, Tasten, Größe, Links, Einfügen, Aussehen und Quittung; `TerminalPane`, `ShellTerminal`, `PaneTerminal` und `StartTerminal` werden dünne Hüllen, ein Store hält die Verbindungen aller Terminals.

**Type:** task

**Blocked by:** 77, 78

**Status:** ready-for-agent

Plan: [Ein Terminal-Modell](../specs/ein-terminal-modell.md), [ADR 0026](../../../docs/adr/0026-ein-terminal-modell.md).

## Abnahmekriterien

- [x] Logik in reinen Modulen unter `src/renderer/src/terminal/` oder Composables, nicht in den `.vue` (Ordnerregel der Oberfläche).
- [ ] Komponententests je Art; E2E-Kern grün; keine sichtbare Änderung (live geprüft mit `npm run live`).
- [ ] Budget des Einstiegs (`npm run budget`) hält.

## Comments

2026-12-16: Gebaut in Welle 4, Prüfung am Ende (Commit bf28c75e0, aus drei Commits des Schreibers zusammengelegt). check:fast gegen origin/main auf diesem Stand grün (12129 bestanden, 25 übersprungen). Budget, E2E und Live-Prüfung stehen aus. Auslegung: `TerminalView` ist die Fläche `TerminalView.vue` plus der Kern `useTerminalView` (Ordnerregel); Abläufe je Art in `use-session-terminal.ts`, `use-shell-terminal.ts`, `use-shell-drop.ts`, `use-start-terminal.ts`; Store `terminal-connections.ts`. `PaneTerminal.vue` unverändert (ohne eigenes xterm). Schreiben und Größe des Session-Terminals schicken jetzt die Verbindung mit, der Hauptprozess wertet sie bei Sessions nicht aus. Offen: `GitActionTerminal.vue` nutzt `useXterm` direkt (gehört zu terminal/80). Berührte E2E: fast alle Fake-Specs mit Terminal, dazu `messen/eingabe-latenz`, `real/start`.

2026-12-16 (Orchestrator, Abschluss): Prüfungen auf dem integrierten Stand: lokal `quality:change -- --base origin/main` ohne Befund, `check:fast -- origin/main` grün (12147 bestanden); die CI (`checks.yml`) trägt der Orchestrator nach. Reviews (Spec, Integration, Standards): kein P0, P1 und P2 behoben. Review-Fixes: 5fb8911ef (Reichweite der Shells nennt die neuen Composables), e67dea728 (Komplexität von launch, attach und useSessionTerminal gesenkt), 964b309af (compose.ts unter max-lines). Offen: Kriterium 2 (E2E-Kern grün ist erfüllt, aber „keine sichtbare Änderung“ nicht live mit `npm run live` geprüft) und Kriterium 3 (Budget des Einstiegs nur über die CI, lokal nicht gemessen). Von Hand: live-Prüfung der Terminals.

2026-12-16 (Orchestrator, CI): `checks.yml` auf `feature/pr85-bau` (Lauf 49864779830): Schnellprüfung, ESLint, Unit-Tests mit Coverage, Build mit Budget, fallow mit Coverage und Node 26 grün; Plattform Windows grün im zweiten Versuch (erst zwei Fälle in `App.test.ts` wackelig, unverändert, zuvor grün), samt Rauchtest des Pakets; Plattform macOS bekam keinen Runner (nach 15 min ohne Schritt abgebrochen) und ist offen.

2026-12-17 (Orchestrator, nach Merge von main): `checks.yml` auf f036b65d1 (Lauf 49932637159) ganz grün, auch Plattform macOS und Windows; `read-model.test.ts` der Inbox scheiterte einmal, unverändert vom Lauf, im Wiederholungslauf grün. E2E Linux läuft im PR.

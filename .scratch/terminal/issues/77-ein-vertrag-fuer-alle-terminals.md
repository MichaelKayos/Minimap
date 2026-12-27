---
stage: verify
---
# 77: Ein Vertrag `terminal.*` mit `TerminalId` für alle Arten

**What to build:** Führt die Marke `TerminalId` und `kind` ein und legt `shell.*` in `terminal.*` zusammen: ein `write`, `resize`, `ack`, `data`, `exit`, `close`; Einträge nur für Sessions oder nur für Shells bleiben eigene Einträge über dieselbe Kennung.

**Type:** task

**Blocked by:** 76

**Status:** ready-for-agent

Plan: [Ein Terminal-Modell](../specs/ein-terminal-modell.md), [ADR 0026](../../../docs/adr/0026-ein-terminal-modell.md).

## Abnahmekriterien

- [x] `TerminalId` in `src/shared/brands.ts` mit Schema; vergeben nur vom Kern.
- [x] Die alten Kanäle `shell.write`, `shell.resize`, `shell.ack`, `shell.data`, `shell.exit`, `shell.close` sind entfernt; die Oberfläche nutzt nur `terminal.*`.
- [x] `checkOutgoing` und Fake-API decken die neuen Einträge; E2E-Kern grün.
- [x] `docs/architecture.md` und Glossar (*Terminal-Kennung*) nachgeführt.

## Comments

Risiko: breiter Umbau in Oberfläche und Routen; in einem Zug je Seite (erst Hauptprozess mit beiden Kanälen, dann Oberfläche, dann alte Kanäle entfernen).

2026-12-16: Gebaut in Welle 2, Prüfung am Ende (Commits ad2f81c17, 41546943b, 98e591746, 41395729c). check:fast gegen origin/main grün (11904 bestanden, 25 übersprungen). E2E-Kern, volles ESLint und fallow stehen aus (Ende des Laufs). Entscheidungen: neues Ereignis `terminal.opened {connection, terminalId, kind}`, die Oberfläche wählt die Verbindung als UUID, `new-session.start` hat dafür `connection`; vor der Kennung verwerfen `shell.forget` (beendet jetzt auch eine offene Shell) und `new-session.close-terminal`; `terminal.detach` nur für Sessions; `ack` vorerst nur bei Shells (terminal/78); `ShellKept` trägt `terminalId`; die Fläche des Session-Terminals trägt `data-session` und `data-terminal`. Offen: Das Lebenszyklus-Ereignis `shell-forget` ruft der Hauptprozess nicht mehr auf, es steht noch in `fixtures/terminal-lifecycle/cases.json`. Berührte E2E: 05b, 25 bis 28, `messen/eingabe-latenz`, inhaltlich alle mit Start-Terminal oder Shell.

2026-12-16 (Orchestrator, Abschluss): Prüfungen auf dem integrierten Stand: lokal `quality:change -- --base origin/main` ohne Befund, `check:fast -- origin/main` grün (12147 bestanden); die CI (`checks.yml`) trägt der Orchestrator nach. E2E lokal (Linux): Kern 39 bestanden; Specs des Laufs (72, 73, 05b, 25–28) 26 bestanden. Reviews (Spec, Integration, Standards): kein P0, P1 und P2 behoben. Review-Fixes: a4b3ad7d7 (totes Lebenszyklus-Ereignis shell-forget entfernt), 1cd22df61 (Importe über @src und @tests), f1cf7d2a5 (Terminalfläche nennt ihre Session `data-terminal-session`), 5fb8911ef. E2E-Kern grün (39 bestanden), ebenso die berührten Specs 05b und 25–28; der Spec 16 scheiterte zunächst am fehlenden `data-session` und wurde behoben.

2026-12-16 (Orchestrator, CI): `checks.yml` auf `feature/pr85-bau` (Lauf 49864779830): Schnellprüfung, ESLint, Unit-Tests mit Coverage, Build mit Budget, fallow mit Coverage und Node 26 grün; Plattform Windows grün im zweiten Versuch (erst zwei Fälle in `App.test.ts` wackelig, unverändert, zuvor grün), samt Rauchtest des Pakets; Plattform macOS bekam keinen Runner (nach 15 min ohne Schritt abgebrochen) und ist offen.

2026-12-17 (Orchestrator, nach Merge von main): `checks.yml` auf f036b65d1 (Lauf 49932637159) ganz grün, auch Plattform macOS und Windows; `read-model.test.ts` der Inbox scheiterte einmal, unverändert vom Lauf, im Wiederholungslauf grün. E2E Linux läuft im PR.

# 73: Host-Dienst `pty` für Git; `bindGit` und `openMonitor` werden eigene Ports

**What to build:** Git startet seine sichtbaren Läufe weiter selbst, über den Dienst `pty` (E139). Die zwei Zugänge an `core` vorbei werden eigene Ports: Git bekommt `GitCli` und `GitFiles` nicht mehr als Argument, der Systemmonitor seinen Zugang zur Diagnose nicht mehr als Closure (E140).

**Type:** task

**Blocked by:** 57, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 137, 139, 140

**Anforderungen:** A10

Einträge, die dieses Ticket entfernt (1 von 122 in `tests/lint/core-glieder-erlaubt.ts`, Stand dieses Branches): `git`: `pty`. Ziel je Eintrag: [Tabelle der Einordnung](../../architecture/research/einordnung/e-host-dienste.md). Vor dem Bau wird gegen `main` neu gezählt; ein Eintrag ohne Ziel hält das Ticket an (E209). Berührt kern-und-ports/02 und 06 (ändern `GitFiles`) und 08 (Schnitt des Ordners `git`).

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] `pty.spawn` startet ein Programm im PTY und führt Ein- und Ausgabe; den Dienst bekommen nur Kern-Erweiterungen (E137).
  - Prüfung: critical · Typtest; Test mit dem Fake des PTY: Start, Eingabe, Ende · manual
- [ ] Der Haupt-Teil von Git bekommt `gitCli` und `gitFiles` an `context.ports` (57) statt `bindGit(internals)`; der Zusammenbau (`git-assembly.ts`, `app/phases/work.ts`) reicht kein `GitInternals` mehr.
  - Prüfung: standard · Typecheck; Suche nach `bindGit` ohne Treffer · manual
- [ ] Der Haupt-Teil des Systemmonitors bekommt seinen Zugang zur Diagnose als eigenen Port an `context.ports` statt als `traces.openMonitor`.
  - Prüfung: standard · Typecheck; Test des Monitors mit dem Fake des Ports · manual
- [ ] Der Eintrag aus dem Hinweis steht nicht mehr in `tests/lint/core-glieder-erlaubt.ts`, gezählt gegen `main` beim Start des Tickets; kein neuer kommt dazu. Hält die Erweiterung dann einen Eintrag, für den die Einordnung kein Ziel nennt, hält das Ticket an und nennt ihn unter `## Comments` (E209).
  - Prüfung: standard · Regeltest `tests/lint/core-glieder.test.ts` läuft mit der kürzeren Liste; Zählung je Erweiterung im Ticket · manual
- [ ] Die Probe „Entfernen“ läuft für `git`, `system-monitor`.
  - Prüfung: standard · Probe „Entfernen“ je genannter Erweiterung · manual
- [ ] Das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · betroffene E2E-Journeys · manual

## Comments

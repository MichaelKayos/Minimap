---
stage: verify
---

# 24: Der Autopilot arbeitet übergebene Draft-PRs ab

**What to build:** Ein Autopilot auf einem anderen Rechner findet Pull Requests mit dem Label, beansprucht einen, holt den Branch in einen eigenen Worktree und arbeitet dessen Tickets ab.

**Type:** task

**Blocked by:** 23

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 1

**Anforderungen:** A3

## Abnahmekriterien

- [x] Zwei Rechner beanspruchen denselben Pull Request gleichzeitig: Genau einer arbeitet.
  - Prüfung: critical · Test mit zwei Autopiloten gegen ein falsches GitHub · manual
  - Beleg: test · tests/unit/main/adapters/github-cli/handed-pulls.test.ts („gehört bei zwei gleichzeitigen Rechnern genau einem“) · c932bac28
  - Beleg: test · tests/unit/main/autopilot/handed-pulls.test.ts („macht von zwei Rechnern nur einer“) · c932bac28
- [x] Ein Label von jemandem ohne Schreibrecht und ein Pull Request aus einem Fork werden nie gestartet.
  - Prüfung: critical · Unit-Test je Fall · manual
  - Beleg: test · tests/unit/main/adapters/github-cli/handed-pulls.test.ts („Nie gestartet“) · c932bac28
- [x] Die Arbeit läuft in einem eigenen Worktree und landet als Commits im selben Pull Request.
  - Prüfung: critical · Test mit echtem Git-Repository · manual
  - Beleg: test · tests/unit/main/git/handed-pulls.real-git.test.ts („arbeitet neben dem ausgecheckten Branch, und die Commits landen im Branch des Pull Requests“) · c932bac28
  - Beleg: test · tests/unit/main/autopilot/handed-pulls.test.ts („meldet nie fertig, solange auf GitHub etwas fehlt“) · c932bac28
- [x] Der Stand wartet, arbeitet oder braucht dich ist auf GitHub lesbar und erscheint im Backlog des Handys.
  - Prüfung: standard · Unit-Test · studio
  - Beleg: test · tests/unit/main/adapters/github-cli/handed-pulls.test.ts („steht als Label da: arbeitet, braucht dich, arbeitet wieder“) · c932bac28
  - Beleg: test · tests/unit/renderer/src/phone/pull-list.node.test.ts („nennt die Gruppen in fester Folge, darin die jüngste Änderung zuerst und unbekannte am Ende“) · c932bac28
- [x] Ohne eingeschalteten Autopiloten fragt der Rechner GitHub dafür nicht ab.
  - Prüfung: standard · Unit-Test · studio
  - Beleg: test · tests/unit/main/autopilot/handed-pulls.test.ts („fragt GitHub ausgeschaltet gar nicht und sonst höchstens einmal je Minute“) · c932bac28

## Comments

- Vor dem Bau klären: wie der Anspruch unteilbar wird (Plan, „Beim Bau zu klären“). Kein Start, bevor das beantwortet ist.
- Ändert Q88 in [Autopilot über Rechner hinweg](../../always-on-agents/specs/rechneruebergreifend.md); beim Bau dort nachziehen.
- Entwurf: [Clickdummy](../prototype/ausbau/README.md)
- Geklärt, wie der Anspruch unteilbar wird: GitHub legt die Referenz `refs/minimap/claims/pr-<Nummer>` nur einmal an. Sie zeigt auf einen eigenen Commit, dessen Nachricht den Anspruch nennt; so erkennt ein Rechner nach verlorener Antwort oder Neustart den eigenen. Danach liest er das Label noch einmal und löst den Anspruch, wenn es fehlt.
- Je Ticket eine Session, nacheinander, im selben Worktree. Der lokale Branch heißt anders als der des Pull Requests; der Agent pusht mit `HEAD:refs/heads/<Branch>`. Vorlage, Profil, Konto und Zeitgrenze sind die des Autopiloten.
- Fragt der Agent, bleibt ein Ticket ungebaut oder ist etwas nicht gepusht, zeigt GitHub `autopilot:question`. Dann ist der nächste Pull Request dran. Nimmt jemand das Label weg, holt der Autopilot den Branch und macht weiter.
- Sind alle Tickets gebaut, gehen die Labels weg. Der Pull Request bleibt ein Entwurf und steht im Backlog unter „Zur Prüfung“.
- Gegen echtes GitHub noch nicht gelaufen.
- 25.12.2026, nach Prüfung des ganzen Vorhabens und Behebung der Befunde: `Entwurf grün` für `c932bac28` ([CI-Lauf 51699601835](https://github.com/MichaelKayos/Minimap/actions/runs/51699601835)). `quality:change` lief wegen des knappen Speichers nicht; Komplexität und CRAP misst der volle Lauf auf dem fertigen Pull Request.
- Nichts davon lief gegen echtes GitHub; die Tests stellen es nach.
- Der Autopilot meldet erst fertig, wenn alle Commits auf GitHub liegen; sonst fragt er. Neue, nicht hinzugefügte Dateien bemerkt diese Prüfung nicht.
- Fällt ein Rechner dauerhaft aus, löst sich sein Anspruch nur von Hand (Anleitung in `docs/remote-control.md`).

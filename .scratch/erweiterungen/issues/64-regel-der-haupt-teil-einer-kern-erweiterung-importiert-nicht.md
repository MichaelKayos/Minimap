# 64: Regel: Der Haupt-Teil einer Kern-Erweiterung importiert nichts aus dem Kern, mit Ausnahmeliste

**What to build:** Ein Regeltest hält, dass der Haupt-Teil einer Kern-Erweiterung aus `src/main` nur die Plugin-API, Ports und eigene Ordner importiert. Was heute darüber hinausgeht, steht in einer Ausnahmeliste, die nur schrumpft (E140).

**Type:** task

**Blocked by:** 56, workflow-board/68, 63, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 97, 140

**Anforderungen:** A10

Kein Eintrag der Erlaubnisliste. Die Erhebung nennt die Fläche in Abschnitt 8: `publish` und `broadcaster`, `WindowPart`, `environmentPathIn`, Funktionen aus `src/main/explorer`, `src/main/studio`, `src/main/whiteboards` (seit Pull Request #79) und `src/main/workflow`, `windowQuestions`, `startCancels`. Grob gezählt beim Schnitt: rund 190 Importpfade (git 47, inbox 37, interactions 31, design-studio 23, studio-assistants 13, canvas 11, extension-development 11, system-monitor 8, pull-requests 5, harness-details 4, worktrees 3); die Liste dieses Tickets ist die genaue Zahl. Die Zahl für `canvas` stammt von vor #79 und ist beim Bau neu zu zählen. Die Liste leeren 88, 89, 90, 91 und 92.

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] Der Test liest jede Datei unter `src/main/ipc/plugins/<id>/` und lässt aus `src/main` nur Importe der Plugin-API, aus `src/main/ports` und aus den eigenen Ordnern der Erweiterung (`scripts/quality/plugin-removal.json`) zu.
  - Prüfung: standard · Regeltest unter `tests/lint/` mit gutem und schlechtem Fall · manual
- [ ] Jeder heutige Import darüber hinaus steht in einer Ausnahmeliste mit Erweiterung, Modul und Ziel: Host-Dienst aus E137, eigener Port oder Operation. Ein Import ohne Eintrag scheitert, ein Eintrag ohne Import auch.
  - Prüfung: standard · Lauf des Regeltests; Zahl der Einträge je Erweiterung unter `## Comments` · manual
- [ ] Ein Import, dessen Ziel keiner der drei Wege ist, steht mit Grund in der Liste und als Frage unter `## Comments`.
  - Prüfung: review · Kommentar im Ticket · manual
- [ ] `docs/architecture.md` nennt die Regel in der Tabelle der Prüfer.
  - Prüfung: standard · Zeile in der Tabelle · manual

## Comments

- 2026-12-25 (Einordnung von #336): Eine weitere Kern-Erweiterung: `azure-devops` importiert aus dem Kern `whileOpen`, `WindowPart` und `publish`; `src/main/azure-devops/` ist ihr eigener Ordner. `pull-requests` importiert neu `whileOpen`. Die Zeilen von `azure-devops` leert azure-devops/19.

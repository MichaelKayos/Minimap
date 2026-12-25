# 81: pull-requests und inbox rufen Board, Workflows, Arbeitsstände und Autopilot über den Katalog

**What to build:** `pull-requests` liest Board, Konfiguration und Workflow-Läufe, bindet Arbeitsstände und meldet dem Autopiloten Änderungen über Operationen und ein Ereignis; `inbox` liest Läufe des Autopiloten und Prüfnotizen und führt die Bücher der Entscheidungen und Rückfragen über Operationen. Drei Dokumente, die auch der Kern liest, bleiben dabei Ports des Kerns (E165).

**Type:** task

**Blocked by:** agenten-zugriff/48, workflow-board/71, workflow-board/72, workflow-board/73, always-on-agents/32, always-on-agents/33, native-agent-sessions/104, native-agent-sessions/105, 40, agenten-zugriff/42, workflow-board/88, workflow-board/79, workflow-board/82, workflow-board/81, native-agent-sessions/108, always-on-agents/35, git/14, git/19, 65, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 137, 143, 161, 162, 165, 183, 192, 228

**Anforderungen:** A10

Einträge, die dieses Ticket entfernt (10 von 122 in `tests/lint/core-glieder-erlaubt.ts`, Stand dieses Branches): `pull-requests`: `workflows`, `workContexts`, `board`, `boardConfig`, `autopilot`, `prProfile`; `inbox`: `autopilot`, `reviewProfile`, `autopilotDecisions`, `autopilotQuestions`. Ziel je Eintrag: [Tabelle der Einordnung](../../architecture/research/einordnung/e-host-dienste.md). Vor dem Bau wird gegen `main` neu gezählt; ein Eintrag ohne Ziel hält das Ticket an (E209). erweiterungen/40 entscheidet vorher, ob der Port `autopilotQuestions` bleibt. `projectId` trägt heute nur `workContexts.read`, über die Kennung eines Arbeitsstands (`src/shared/contract/work-contexts.ts:123`). Entschieden mit E228 (war Vorschlag V8 der Einordnung): `pullRequests.*` antwortet am Tor mit `extension-off`, wenn `pull-requests` aus ist; der Kern nutzt den Fachcode intern weiter (der Autopilot liest `prProfile` über seinen Port). Kriterium, Zuordnung am Katalogeintrag und Regeltest trägt 83 (Kriterium 7). Läuft dieses Ticket danach, trägt es die Zuordnung für seine Operationen ein; läuft es davor, trägt jenes sie nach. Pull Request #333 fügt `pull-requests` das Glied `machine` und drei Beiträge an den Kern hinzu (`pullRequestFacts`, `pullRequestClaims`, `autopilotTemplates`); sie haben in der Tabelle noch kein Ziel und halten dieses Ticket an, bis sie eines haben (E209).

**Wartet auf:** Pull Request #333 in `main` (E143)

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] Jede Methode, die eine Erweiterung bisher über eines der Glieder aus dem Hinweis rief, ist eine Operation im Katalog (Bereiche Board, Workflows, Arbeitsstände und Autopilot) und steht unter `calls` in den Daten der Erweiterung (E162, E183). Ein Handler ruft sie über `context.call` mit dem Aufrufer seiner Anfrage; nur Arbeit ohne Anfrage (Takt, Start, Beobachter) ruft als `plugin` und nennt die Umgebung je Aufruf (E161, E217). Einen Grund des Tors reicht der Handler unverändert als eigene Antwort weiter und ruft, was abgewiesen werden kann, vor seinem ersten Schreiben (E210; Abschnitt 3 der Einordnung, „Weiterruf durchs Tor“). Welche Operation welchen Eintrag ersetzt und welches Ticket sie baut, steht in Abschnitt 9 der Einordnung; eine Operation, die dort nicht steht, legt dieses Ticket nicht an, sie steht als Frage unter `## Comments`.
  - Prüfung: critical · Test je Operation mit dem Aufrufer der Anfrage (Fenster und `minimap-agent`) und mit einem Takt als `plugin`; Test: Eine Operation außerhalb von `calls` wird abgewiesen; Test: Ein Grund des Tors kommt unverändert beim Aufrufer an, und nichts ist halb geschrieben · manual
- [ ] Der Autopilot erfährt eine Änderung an einem Pull Request über das Ereignis `pull-requests.changed`, das er abonniert; `pull-requests` hält `core.autopilot` nicht.
  - Prüfung: standard · Test: Pull Request ändern, der Autopilot wertet neu aus · manual
- [ ] `inbox` liest die Prüfnotizen der Tickets über `workflow.reviewNotes` und führt die Verknüpfung mit einem Chat über `workflow.reviewLinks` und `workflow.linkReview`, die dieses Ticket anlegt (Lücke L7 der Einordnung); der Port `reviewProfile` bleibt beim Kern (E165).
  - Prüfung: standard · Test je Operation · manual
- [ ] `inbox` führt die Bücher der Entscheidungen und Rückfragen der Autopilot-Läufe über die Operationen `autopilots.decisions.*` und `autopilots.questions.*` des Bereichs Autopilot; die Ports `autopilotDecisions` und `autopilotQuestions` bleiben beim Kern (E165).
  - Prüfung: critical · Test je Operation; Typecheck ohne die zwei Glieder · manual
- [ ] Die Handler der Operationen `pullRequests.*` liegen beim Port `prProfile` im Kern (E165, E192); der Haupt-Teil von `pull-requests` hält das Dokument nicht.
  - Prüfung: critical · Typecheck; bestehende Tests der Pull Requests laufen · manual
- [ ] Die Einträge aus dem Hinweis stehen nicht mehr in `tests/lint/core-glieder-erlaubt.ts`, gezählt gegen `main` beim Start des Tickets; kein neuer kommt dazu. Hält die Erweiterung dann einen Eintrag, für den die Einordnung kein Ziel nennt, hält das Ticket an und nennt ihn unter `## Comments` (E209).
  - Prüfung: standard · Regeltest `tests/lint/core-glieder.test.ts` läuft mit der kürzeren Liste; Zählung je Erweiterung im Ticket · manual
- [ ] Die Probe „Entfernen“ läuft für `pull-requests`, `inbox`, und das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · Probe „Entfernen“ je genannter Erweiterung; betroffene E2E-Journeys · manual
- [ ] `pull-requests` liest die Kennung des Projekts einer Umgebung aus `workContexts.assignments` (Feld `projectId`, Tabelle „L9 je Feld“ der Einordnung), ohne vorher die Kennung eines Arbeitsstands zu kennen. Soll die Operation das Feld nicht tragen, steht das als benannte Lücke unter `## Comments` und hält den Eintrag `workContexts` an.
  - Prüfung: standard · Test der Operation mit dem Aufrufer der Anfrage · manual

## Comments

- 2026-12-25 (ABGLEICH-2): `machine` und `settings`, die Pull Request #333 `pull-requests` gegeben hat, haben jetzt ein Ziel in der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md#stand-nach-333) (Vorschlag V23): `machine` geht mit `pullRequests.claim`, `releaseClaim` und `claims` in den Handlern im Kern auf (E192), `settings` wird der Host-Dienst `settings` aus erweiterungen/65. Dieses Ticket entfernt damit 12 Einträge statt 10 und braucht zusätzlich erweiterungen/65; V23 gilt (Entscheidung des Art-Directors, 25. Dezember 2026; der Nutzer kann sie bei der Abnahme ändern). Gezählt auf `84c76d0be` hat die Liste 131 Einträge, `pull-requests` 13. Die drei Beiträge an den Kern (`pullRequestFacts`, `pullRequestClaims`, `autopilotTemplates`) sind keine Glieder von `core` und stehen weiter ohne Ziel.
- 2026-12-25 (Einordnung von #336): `pull-requests` hat das Glied `capabilities` dazubekommen: Der Haupt-Teil fragt `pull-request-source` und reicht die Plattform in `ports.pullRequestGit` (`everyPlatform` in `src/main/ipc/plugins/pull-requests/index.ts`). Ziel ([Einordnung](../../architecture/research/einordnung/e-host-dienste.md#stand-nach-336), Vorschlag V24): Die Handler `pullRequests.*` liegen im Kern (E192) und fragen die Fähigkeit dort; das Glied fällt mit diesem Ticket, das damit 13 Einträge entfernt. Kein Kriterium geändert.

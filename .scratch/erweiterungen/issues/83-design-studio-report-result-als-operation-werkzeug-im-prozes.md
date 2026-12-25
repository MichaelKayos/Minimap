# 83: design-studio: `report_result` als Operation, Werkzeug im Prozess über `session-tools`

**What to build:** Das Werkzeug `report_result` einer aus dem Studio gestarteten Session wird eine Operation, die das Studio zum Katalog beiträgt; für die Schleife von Ollama bietet es das Werkzeug über die bestehende Fähigkeit `session-tools` an. `interactions` findet die Session eines Prototyps über eine lesende Operation des Studios.

**Type:** task

**Blocked by:** agenten-zugriff/48, agenten-zugriff/41, design-studio/30, design-studio/31, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 137, 161, 162, 183, 192, 228, 265

**Anforderungen:** A10

Einträge, die dieses Ticket entfernt (4 von 122 in `tests/lint/core-glieder-erlaubt.ts`, Stand dieses Branches): `design-studio`: `ports.studioTool`, `cli`, `localTools`; `interactions`: `studioProfile`. Ziel je Eintrag: [Tabelle der Einordnung](../../architecture/research/einordnung/e-host-dienste.md). Vor dem Bau wird gegen `main` neu gezählt; ein Eintrag ohne Ziel hält das Ticket an (E209). `design-studio.reportResult` und `design-studio.sessionOf` sind Vorschläge der Einordnung nach E146 (Abschnitt 9, Lücke L10); eine beigetragene Operation muss mit der Kennung der Erweiterung beginnen (`src/shared/plugins/define.ts:255` auf #351).

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

Entschieden mit E228 (war Vorschlag V8 der Einordnung, Befund 12 der dritten Prüfung): Kriterium 7 trägt die Antwort `extension-off` für Operationen nach E192 und die Zuordnung am Katalogeintrag. Es steht hier, weil dieses Ticket `extension-off` schon für `design-studio.sessionOf` prüft und Platz hat; die Operationen selbst bauen 58 (`git.fileReview`, `git.saveFileReview`) und 81 (`pullRequests.*`). Läuft eines von ihnen später, verlangt der Regeltest dort die Zuordnung. Die Form der Zuordnung legt dieses Ticket fest. E228 sagt nicht, ob bei abgeschalteter Erweiterung `git` auch die übrigen Operationen `git.*` des Bereichs Git so antworten; das Ticket trägt je Eintrag ein, wem er gehört, und nennt offene Fälle unter `## Comments`.

## Abnahmekriterien

- [ ] `report_result` ist die Operation `design-studio.reportResult` des Studios im Server `minimap`; das Tor kennt den Aufrufer am Token, die Zuordnung über die PID einer Session (`cli.listAgents`) entfällt.
  - Prüfung: critical · Test: Aufruf mit dem Token einer Session und mit einem fremden Token · manual
- [ ] Die Fähigkeit `session-tools` trägt auch ein Werkzeug im Prozess; das Studio bietet `report_result` darüber an, solange es läuft.
  - Prüfung: standard · Test mit der Schleife von Ollama und dem Schalter des Studios · manual
- [ ] `interactions` liest über die Operation `design-studio.sessionOf` des Studios, welcher Session ein Prototyp zugeordnet ist; das Dokument `studioProfile` liest nur das Studio. Ist das Studio aus, antwortet die Operation mit `extension-off`, und `interactions` läuft weiter.
  - Prüfung: standard · Test der Operation mit dem Aufrufer der Anfrage; Test mit dem Schalter des Studios · manual
- [ ] Die Einträge aus dem Hinweis stehen nicht mehr in `tests/lint/core-glieder-erlaubt.ts`, gezählt gegen `main` beim Start des Tickets; kein neuer kommt dazu. Hält die Erweiterung dann einen Eintrag, für den die Einordnung kein Ziel nennt, hält das Ticket an und nennt ihn unter `## Comments` (E209).
  - Prüfung: standard · Regeltest `tests/lint/core-glieder.test.ts` läuft mit der kürzeren Liste; Zählung je Erweiterung im Ticket · manual
- [ ] Die Probe „Entfernen“ läuft für `design-studio`, `interactions`.
  - Prüfung: standard · Probe „Entfernen“ je genannter Erweiterung · manual
- [ ] Das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · betroffene E2E-Journeys · manual
- [ ] Eine Operation, deren Handler nach E192 im Kern liegt (`pullRequests.*`, `git.fileReview`, `git.saveFileReview`), antwortet am Tor mit `extension-off`, wenn ihre Kern-Erweiterung global oder für die Umgebung des Aufrufs aus ist, für jede Art von Aufrufer (E228). Welcher Erweiterung eine solche Operation gehört, steht am Katalogeintrag. Der Kern nutzt den Fachcode intern weiter: Der Autopilot liest die Pull Requests auch bei abgeschalteter Erweiterung.
  - Prüfung: critical · Test je Operation nach E192, die es beim Bau gibt, mit dem Schalter ihrer Erweiterung: aus, aus für eine Umgebung, an; Test: Der Autopilot wertet Pull Requests bei abgeschalteter Erweiterung weiter aus; Regeltest: Eine Operation des Kerns mit dem Präfix einer Kern-Erweiterung ohne Zuordnung am Katalogeintrag scheitert · manual
- [ ] Die sechs Operationen `ecs.*` gehören dem Design-Studio, auch die nur rechnenden (E265); das steht am Katalogeintrag und im Rezept `docs/howto/ecs-cli-mcp.md`. Ist das Studio aus, fehlen sie in der Liste jedes Aufrufers, und ein Aufruf bekommt `extension-off`.
  - Prüfung: critical · Test je Operation `ecs.*` mit dem Schalter des Studios: Liste und Aufruf, aus und an; Rezept gegen das Verhalten gelesen · manual

## Comments

25.12.2026 · Offener Fall `ecs.*` (Gegenprüfung nach dem Merge von #351). Heute stehen alle sechs Operationen im Katalog des Kerns (`src/shared/agent-api/kernel-operations.ts`). Ist das Studio aus, bleiben sie in der Liste: `ecs.list`, `ecs.simulate`, `ecs.explain`, `ecs.replay` und die öffentlichen Definitionen von `ecs.inspect` antworten weiter, das Produktmodell (`ecs.inspect` mit `studio:model`, `ecs.edit`) ergibt `unavailable`.

- Nach dem Wortlaut folgt `extension-off` für sie weder aus ADR 0047 noch aus E228: Die ADR regelt Operationen, die eine Kern-Erweiterung in `definePlugin` beiträgt; E228 gilt über E192 für Operationen mit dem Präfix einer Kern-Erweiterung, und `ecs` ist keiner. Der Regeltest aus Kriterium 7 findet sie darum auch nicht.
- Für die Zuordnung spricht der Grund hinter E228 in der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) (Fachliches einer abgeschalteten Erweiterung bleibt über den Katalog nicht erreichbar) und dass der Plan `ecs.*` beim Studio führt (Schritt 9). Das trifft das Produktmodell; die rechnenden Operationen lesen nichts aus dem Studio.
- Entschieden mit E265 (Luis, 25.12.2026): alle sechs gehören dem Studio, ohne Ausnahme für die rechnenden. Dann verschwindet der Bereich als Ganzes, und das Tor antwortet mit einem Grund statt mit zweien.

# 84: Inbox und Interaktionen: Operationen und ein Ereignis statt des Behälters `contributions`

**What to build:** Inbox und Interaktionen hängen heute über den Behälter `contributions` in beide Richtungen aneinander. Daraus werden Operationen und ein Ereignis des jeweiligen Eigentümers (E139); der Server `/mcp/inbox` geht in Operationen der Inbox im Server `minimap` auf.

**Type:** task

**Blocked by:** agenten-zugriff/48, agenten-zugriff/42, agenten-zugriff/41, agent-inbox/62, agent-inbox/63, 77, app-rahmen/133, agent-inbox/64, mcp-server/15, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 137, 139, 161, 162, 183

**Anforderungen:** A10

Einträge, die dieses Ticket entfernt (5 von 122 in `tests/lint/core-glieder-erlaubt.ts`, Stand dieses Branches): `inbox`: `contributions`, `ports.inboxHttpServer`, `mcpEndpoint`, `settings`; `interactions`: `contributions`. Ziel je Eintrag: [Tabelle der Einordnung](../../architecture/research/einordnung/e-host-dienste.md). Vor dem Bau wird gegen `main` neu gezählt; ein Eintrag ohne Ziel hält das Ticket an (E209). Der Behälter liegt in `src/main/ipc/plugins/contributions.ts`. Den Schalter `mcpServerInbox` liest danach der Server `minimap` im Kern (app-rahmen/133). `interactions.decision` ist ein Vorschlag der Einordnung nach E146 (Lücke L10). Warum die Kennung als Text gerufen wird: Die Probe „Entfernen“ nimmt die andere Erweiterung samt ihrer Operationen aus der Kopie und lässt die Typprüfungen laufen (`scripts/lib/plugin-removal-run.mjs:1-5`; Abschnitt 3 der Einordnung, Regel 6).

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] Eine Frage über die Inbox an einen Agenten übergeben ist eine Operation der Inbox (Empfänger lesen, zustellen); die Entscheidung einer Interaktionsseite ist die lesende Operation `interactions.decision` der Interaktionen.
  - Prüfung: critical · Test je Operation mit dem Aufrufer der Anfrage · manual
- [ ] Das Warten einer Session auf eine Entscheidung ist ein Ereignis der Interaktionen, das die Inbox abonniert. Die Operation der anderen Erweiterung ruft jede der beiden über `context.call` mit der Kennung als Text und liest die Antwort mit einem eigenen Schema; ein `uses` zwischen ihnen gibt es nicht. Ist eine der beiden aus oder entfernt, läuft die andere weiter und bekommt `extension-off` oder `unknown-operation`.
  - Prüfung: critical · Test mit dem Schalter jeder der beiden Erweiterungen; Probe „Entfernen“ für jede der beiden allein · manual
- [ ] Das Wecken einer Session frischt ihr Token in der Operation zum Fortsetzen auf (77); der Behälter trägt dafür nichts mehr. Auf diesem Branch ist das der Beitrag zum Wecken der Interaktions-Sessions, nach Pull Request #351 ist er schon entfallen.
  - Prüfung: standard · Test: Session wecken, Token gültig · manual
- [ ] Die Werkzeuge der Inbox sind Operationen im Server `minimap`. Die Erweiterung baut keinen eigenen Server, hängt nichts am Endpunkt ein und liest den Schalter `mcpServerInbox` nicht mehr selbst.
  - Prüfung: critical · Test: Aufruf über MCP gegen den Katalog; kein `mount` im Zusammenbau · manual
- [ ] Die Einträge aus dem Hinweis stehen nicht mehr in `tests/lint/core-glieder-erlaubt.ts`, gezählt gegen `main` beim Start des Tickets; kein neuer kommt dazu. Hält die Erweiterung dann einen Eintrag, für den die Einordnung kein Ziel nennt, hält das Ticket an und nennt ihn unter `## Comments` (E209).
  - Prüfung: standard · Regeltest `tests/lint/core-glieder.test.ts` läuft mit der kürzeren Liste; Zählung je Erweiterung im Ticket · manual
- [ ] Die Probe „Entfernen“ läuft für `inbox`, `interactions`.
  - Prüfung: standard · Probe „Entfernen“ je genannter Erweiterung · manual
- [ ] Das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · betroffene E2E-Journeys · manual

## Comments

# 67: Drei Operationen im Katalog: Ticket anlegen, Ticket verschieben, Board lesen

**What to build:** Die drei Operationen, mit denen das erste Inkrement die Hypothese des Plans prüft: das Board eines Ordners lesen, ein Ticket anlegen und ein Ticket verschieben, als Einträge im Katalog des Kerns unter dem Präfix `board.` (E146), mit den Handlern, die auch das Fenster nutzt.

**Type:** task

**Blocked by:** agenten-zugriff/24, agenten-zugriff/39

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 4 · Entscheidungen 67, 76, 97, 146, 275

**Anforderungen:** A2, A3, A4

Baut auf Pull Request #351 auf (agenten-zugriff/24). Der Präfix ist `board.` (E146), die Verben legt das Ticket fest. Unter den 14 Kern-Erweiterungen (`src/shared/plugins/contracts.ts`) ist keine `board`, und eine Erweiterung trägt nur Kennungen mit ihrer eigenen Kennung als Präfix bei (`PluginOperation` in `src/shared/plugins/define.ts`); darum der Katalog des Kerns. Rezept: `docs/howto/neue-operation-der-agenten-api.md`. Die Handler bekommen die Dienste des Boards als Teile der Fabrik (`AgentApiHandlerParts`, verdrahtet in `src/main/app/agent-api-wiring.ts`); einen Import aus dem Ordner des Boards muss `.fallowrc.main.jsonc` der Zone `agent-api` erlauben (heute nur `view`). Geteilte Dateien: `src/shared/agent-api/kernel-operations.ts`, `src/main/agent-api/handlers.ts` und die Zeile `AGENT_API_VERSION` in `src/shared/agent-api/define-operation.ts` (nach #351 `1.3`; eine neue Operation erhöht die Nebennummer) mit agenten-zugriff/34, agenten-zugriff/39, agenten-zugriff/45, agenten-zugriff/44 und agenten-zugriff/42. Reihenfolge der Schreiber an diesen Dateien, als Blocker gesetzt: agenten-zugriff/34, agenten-zugriff/39, dieses Ticket, agenten-zugriff/45, agenten-zugriff/44, agenten-zugriff/42. Heute antwortet das Board nur über das Ereignis `snapshot` nach `workflow.show`; eine Session startet es nur als Nebenwirkung (`ticketSession`, `startSession` bei `workflow.create-feature`), das gehört nicht hierher.

**Wartet auf:** Pull Request #351 in `main` (E109, E143)

## Abnahmekriterien

- [ ] Eine Operation liefert das Board eines Ordners (Spalten, Features, Tickets mit Status und Blockern) als Ergebnis des Aufrufs, nicht als Ereignis `snapshot`; Stufe `see`.
  - Prüfung: standard · Test gegen ein Projekt unter `fixtures/` · manual
- [ ] Eine Operation legt ein Ticket im Format von `docs/agents/issue-tracker.md` an und antwortet mit Bereich und Nummer; Stufe `control`. Ist die Nummer vergeben, nimmt sie die nächste freie.
  - Prüfung: critical · Test: Die Datei gleicht Byte für Byte der, die das Board im Fenster für dieselbe Eingabe schreibt · manual
- [ ] Eine Operation setzt Status und Spalte eines Tickets wie das Ziehen im Fenster. Ein unbekanntes Ticket oder ein unzulässiger Wechsel antwortet mit einem geschlossenen Grund. Jeder eigene Grund trägt seine Klasse (`reasons` ist seit Pull Request #351 ein Objekt „Grund → Klasse“; `not-found` und `revision-changed` kommen aus `COMMON_REASONS`) und sein Wort in beiden Sprachen.
  - Prüfung: standard · Test je Grund · manual
- [ ] Für CLI und MCP entsteht kein Code neben den drei Katalogeinträgen (E97).
  - Prüfung: review · Der Diff ändert keine Datei der Gesichter und fügt dort keine hinzu: `src/shared/agent-api/cli-face.ts`, `mcp-face.ts`, `session-tools.ts`, `src/main/app/minimap-cli.ts`, `src/main/agent-api/mcp-server.ts`, `door.ts`, `src/main/adapters/agent-api-stdio/` · manual
- [ ] Die Operationen laufen ohne Fenster und nehmen den Ordner vom Aufrufer. Der Ordner ist die Umgebung des Aufrufers (`caller.environment`, Ziel `callerScope`); `--folder` eines Aufrufs ändert sie nicht.
  - Prüfung: standard · Test im Zusammenbau ohne Fenster · manual
- [ ] Schreibt das Fenster zugleich an derselben Datei, geht keine der beiden Änderungen verloren: Die Operation schreibt über denselben Weg wie das Board.
  - Prüfung: critical · Test mit zwei gleichzeitigen Schreibvorgängen · manual
- [ ] Die drei Operationen heißen `board.<verb>` und stehen im Katalog des Kerns: eine Datei unter `src/shared/agent-api/operations/`, je eine Zeile in `KERNEL_OPERATIONS`, die Handler in `agentApiHandlers`. Kommt später eine Kern-Erweiterung `board`, ziehen die Einträge ohne Umbenennen um (E146).
  - Prüfung: standard · Unit-Test des Katalogs: Kennungen, Stufen und Gründe; `AGENT_API_VERSION` ist um eine Nebennummer erhöht · manual
- [ ] Ein Aufrufer mit `control` setzt `ready-for-agent` und zieht ein Ticket in die Auslöserspalte, auch wenn das einen eingeschalteten Autopiloten oder Auslöser startet; mit `see` wird er abgewiesen, und nichts ändert sich (E275). Die Beschreibung der Operation nennt die Folge: Der Wechsel kann von selbst einen Lauf starten.
  - Prüfung: critical · Test je Stufe mit beiden Wechseln; Test: Die Beschreibung im Katalog nennt die Folge, in CLI und MCP gleich · manual

## Comments
- 2026-12-25 (Entscheidung des Nutzers): E275: Ein Aufrufer mit `control` darf `ready-for-agent` setzen und in die Auslöserspalte ziehen; die Beschreibung nennt die Folge. Die Tagesgrenze baut [workflows/91](../../workflows/issues/91-starts-je-tag-auch-fuer-ausloeser-durch-tickets.md), sie hält dieses Ticket nicht auf.
- 2026-12-25 (PLAN79-15): E275 stand nur im Kommentar darüber. Das letzte Kriterium prüft jetzt Stufe und Hinweis.
- 2026-12-25 (Einordnung von #284): `workflow.createTicket` nimmt jetzt `feature: null` für ein Ticket ohne Feature (`src/shared/contract/workflow.ts`); es kommt ins Feature „Ohne Feature“, das bei Bedarf entsteht (`ensureWithoutFeature` in `src/main/workflow/without-feature.ts`). `board.create-ticket` kennt das noch nicht, und `board.show` sagt nicht, welches Feature das ist (`withoutFeature`). Die Kriterien hier bleiben; beides ergänzt [72](72-board-schreiben-tickets-aendern.md). Beim Zusammenführen: Fenster und Operation teilen sich auf dem Branch dieses Tickets `newTicketFields`. `null` gehört vorerst nur an den Fenstervertrag, sonst antwortet `board.create-ticket` darauf mit `not-found` und `board.show` nimmt es als Filter an.

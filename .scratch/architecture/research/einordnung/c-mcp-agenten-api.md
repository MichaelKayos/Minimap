# Einordnung des Fenstervertrags: MCP und Agenten-API

Stand: 24.12.2026, Zweig `feature/zielarchitektur-umbau-tickets`. Grundlage: Plan `.scratch/architecture/specs/zielarchitektur.md` (A2, A4, A11, A23, E86, E87, E88, „Zählung des Fenstervertrags je Bereich“). Die Tabelle ist aus dem geladenen Vertrag erzeugt (`src/shared/contract/index.ts`, 816 Einträge: 623 Anfragen, 72 Nachrichten, 121 Ereignisse); kein Eintrag dieses Bereichs fehlt oder steht doppelt.

## Vertragsdateien

`src/shared/contract/mcp-endpoint.ts`, `mcp-project.ts`, `agent-access.ts`, `agent-door.ts`, `client-tokens.ts`; Routen unter `src/main/ipc/routes/` (`mcp-endpoint.ts`, `mcp-project.ts`, `agent-access.ts`, `agent-door.ts`, `client-tokens.ts`). `workContextMcp` gehört zu den Arbeitsständen und nicht hierher.

**Wie gelesen:** Die Verträge sind Eintrag für Eintrag gelesen. Die Routen sind nur stichprobenweise gelesen; die meisten Einträge sind nach Name und Kommentar des Vertrags eingeordnet.

## Zusammenfassung

Aufrufbare Einträge: **21** (21 Anfragen, 0 Nachrichten); dazu 5 Ereignisse, die keine Zeile bekommen. Die Zahlen decken sich mit der Zählung des Plans.

| Einordnung | Einträge |
| --- | --- |
| lesend | 6 |
| nur Mensch | 9 |
| fensterprivat | 1 |
| offen | 5 |
| **Summe** | **21** |

Die offenen Zeilen sind entschieden; den Ausgang je Zeile nennt der Nachtrag am Ende.

Lesarten: „Stufe“ nennt bei `nur Mensch` „Besitzer“ (das Tor nimmt den Aufruf nur vom Fenster an, gleich mit welcher Stufe, A23); bei `fensterprivat`, `Protokoll` und `entfällt` steht ein Strich, weil keine Operation entsteht. In der Bemerkung steht zuerst, woher die Umgebung kommt: „Umgebung vom Fenster“ (die Route nimmt sie vom rufenden Fenster, als Operation wird sie ein Argument), „Umgebung als Argument, gegen das Fenster geprüft“, „Umgebung als Argument, ein Fenster muss sie zeigen (`not-open`)“, „ohne Umgebung (Profil)“, „ohne Umgebung (Erweiterungs-Host)“, „hängt am rufenden Fenster“ (braucht `needsApp`) oder „Pfad als Argument“ (ein Ordner oder eine Sandbox, kein Fenster nötig). Die Marke `reads` des Vertrags heißt nicht „lesend“: Sie gilt auch für Einträge, die nur das Fenster bedienen.

## Offene Einträge mit Frage und Empfehlung

Offen sind 5 Einträge: `mcpEndpoint.token`, `mcpEndpoint.monitor`, `agentAccess.decline`, `agentAccess.revoke`, `agentAccess.revokeAll`.

- **M2 `mcpEndpoint.token`: lesend oder nur Mensch?** Der Eintrag trägt `reads`, gibt aber das Maschinen-Token im Klartext zurück; die Regelliste nennt nur Anlegen und Widerrufen von Tokens. Empfehlung: nur Mensch; kein anderer Aufrufer bekommt den Wert.
- **M3 `mcpEndpoint.monitor`: lesend für alle oder nur Besitzer?** Der Monitor zeigt profilweit alle verbundenen Clients und ihre letzten Aufrufe, auch die anderer Ordner. Empfehlung: nur für den Besitzer, bis er sich je Ordner filtern lässt; danach lesend mit `see` (Zeile „Operationen für das ganze Profil“ des Plans: nur mit dem, was die Ordner des Aufrufers betrifft).
- **M1 `agentAccess.decline`, `revoke`, `revokeAll`: nur Mensch auch beim Senken?** A23 nennt Erteilen und Heben; diese drei lehnen ab oder nehmen zurück. Empfehlung: nur Mensch. Sonst kann ein Agent mit `control` anderen Agenten den Zugriff nehmen oder offene Anfragen ablehnen. Dass ein Halter seinen eigenen Zugriff abgibt, wäre eine eigene, spätere Operation.

## Eingeordnet, aber zu bestätigen

Die Regeln entscheiden diese Fälle; die Einordnung dehnt sie aber oder hat eine Folge, die der Nutzer kennen sollte.

- `mcpEndpoint.disconnect` ist als nur Mensch eingeordnet, weil es profilweit die Clients aller Ordner trennt (A11).
- `agentAccess.list`, `agentAccess.preGrants` und `clientTokens.list` sind lesend mit `see` eingeordnet. Sie zeigen einem Agenten, wer sonst Zugriff auf den Ordner hat (Namen, Stufen, Fristen; nie ein Token).

## Anmerkungen

- `mcpEndpoint.state` und `agentDoor.state` passen in `core.status` (E19). Port und „Mit der App starten“ des Endpunkts sowie die Schalter der MCP-Server sind Einstellungen mit dem Merkmal „trägt Rechte“ und laufen über `settings.set`.
- `agentAccess.preGrants` und `agentAccess.setPreGrant` fallen auf `settings.get` und `settings.set` (`agentApiAccess`). E88 beschränkt bei Einstellungen mit dem Merkmal „trägt Rechte“ das Schreiben auf den Besitzer; zum Lesen sagt es nur, dass der Wert geprüft wird.
- Bis auf `mcpEndpoint.*` und `agentDoor.state` (profilweit) nehmen alle Einträge die Umgebung vom rufenden Fenster.

## Vorschlag zur Teilung in Tickets

Je Gruppe höchstens etwa 15 Operationen. Offene Einträge stehen in keiner Gruppe; die Notiz nennt, wohin sie nach der Entscheidung gehören. Fensterprivate Einträge bleiben im Fenstervertrag und brauchen kein Ticket.

- **MC-1 Zugang lesen** (lesend; 6 Einträge, 3 Operationen): `mcpEndpoint.state`, `mcpProject.status`, `agentAccess.list`, `agentAccess.preGrants`, `agentDoor.state`, `clientTokens.list`. Notiz: `mcpEndpoint.state` und `agentDoor.state` gehen in `core.status` auf, `preGrants` in `settings.get`; nach M3 dazu `mcpEndpoint.monitor`
- **MC-2 Nur Mensch: Endpunkt, Tokens, Projektdatei** (nur Mensch; 7 Einträge, 7 Operationen): `mcpEndpoint.start`, `mcpEndpoint.stop`, `mcpEndpoint.renewToken`, `mcpEndpoint.disconnect`, `mcpProject.apply`, `clientTokens.create`, `clientTokens.revoke`. Notiz: nach M2 dazu `mcpEndpoint.token` (dann 8)
- **MC-3 Nur Mensch: Zugriffe erteilen und nehmen** (nur Mensch; 2 Einträge, 1 Operation): `agentAccess.grant`, `agentAccess.setPreGrant`. Notiz: `setPreGrant` fällt auf `settings.set`; nach M1 dazu `decline`, `revoke`, `revokeAll` (dann 4)

## Tabelle

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Bemerkung |
| --- | --- | --- | --- | --- | --- |
| `mcpEndpoint.state` | Zustand des MCP-Endpunkts lesen | lesend | see | Ergebnis + Strom (`mcp-endpoint.state-changed`) | ohne Umgebung (Profil). Passt auch in `core.status` |
| `mcpEndpoint.start` | MCP-Endpunkt starten | nur Mensch | Besitzer | Ergebnis | ohne Umgebung (Profil). Schaltet einen MCP-Server. Port und „Mit der App starten“ gehen über `settings.set` |
| `mcpEndpoint.stop` | MCP-Endpunkt stoppen | nur Mensch | Besitzer | Ergebnis | ohne Umgebung (Profil). Schaltet einen MCP-Server |
| `mcpEndpoint.token` | Maschinen-Token des Endpunkts lesen | offen | Besitzer | Ergebnis | ohne Umgebung (Profil). Trägt `reads`, gibt aber ein Geheimnis im Klartext zurück; die Regeln nennen nur Anlegen und Widerrufen. Frage M2 |
| `mcpEndpoint.renewToken` | Maschinen-Token erneuern | nur Mensch | Besitzer | Ergebnis | ohne Umgebung (Profil). Wie Anlegen und Widerrufen eines Tokens; alle Verbindungen enden |
| `mcpEndpoint.monitor` | Verbundene Clients und letzte Aufrufe lesen | offen | see oder Besitzer | Ergebnis + Strom (`mcp-endpoint.monitor-changed`) | ohne Umgebung (Profil). Gilt für das ganze Profil und lässt sich heute nicht je Ordner filtern. Frage M3 |
| `mcpEndpoint.disconnect` | Verbindungen eines MCP-Servers trennen | nur Mensch | Besitzer | Ergebnis | ohne Umgebung (Profil). Wirkt auf das ganze Profil (A11): trennt auch die Clients anderer Ordner |
| `mcpEndpoint.startupHint` | Einmaligen Hinweis „Port belegt“ abholen | fensterprivat | – | – | ohne Umgebung (Profil). Verbraucht Zustand: Das erste Fenster bekommt ihn, jedes weitere `null` |
| `mcpProject.status` | Stand der MCP-Einträge in Projektdateien mit Diffs lesen | lesend | see | Ergebnis | Umgebung vom Fenster. Die Vorschau zu `apply` |
| `mcpProject.apply` | MCP-Eintrag in eine Projektdatei schreiben oder entfernen | nur Mensch | Besitzer | Ergebnis | Umgebung vom Fenster. Nur auf Klick (ADR 0028, L8) |
| `agentAccess.list` | Erteilte Zugriffe und offene Anfragen lesen | lesend | see | Ergebnis + Strom (`agent-access.changed`) | Umgebung vom Fenster. Zeigt einem Aufrufer, wer sonst Zugriff auf den Ordner hat |
| `agentAccess.grant` | Zugriff mit Stufe und Frist erteilen | nur Mensch | Besitzer | Ergebnis | Umgebung vom Fenster. A23 |
| `agentAccess.decline` | Anfrage auf Zugriff ablehnen | offen | Besitzer | Ergebnis | Umgebung vom Fenster. Senkt statt zu heben; A23 nennt nur Erteilen und Heben. Frage M1 |
| `agentAccess.revoke` | Zugriff eines Halters beenden | offen | Besitzer | Ergebnis | Umgebung vom Fenster. Beendet auch einen vorab erteilten Zugriff in den Einstellungen. Frage M1 |
| `agentAccess.revokeAll` | Alle Zugriffe der Umgebung beenden | offen | Besitzer | Ergebnis | Umgebung vom Fenster. Frage M1 |
| `agentAccess.preGrants` | Zeilen „Vorab erteilt“ lesen | lesend | see | Ergebnis | Umgebung vom Fenster. Liest die Einstellung `agentApiAccess` (trägt Rechte, E88; das Merkmal beschränkt das Schreiben, nicht das Lesen). Fällt auf `settings.get` |
| `agentAccess.setPreGrant` | Zugriff vorab ohne Frist erteilen | nur Mensch | Besitzer | Ergebnis | Umgebung vom Fenster. Fällt auf `settings.set` (`agentApiAccess`, trägt Rechte) |
| `agentDoor.state` | Zustand der lokalen Tür lesen | lesend | see | Ergebnis + Strom (`agent-door.state-changed`) | ohne Umgebung (Profil). Passt in `core.status`; wer über die Tür fragt, kennt die Antwort schon |
| `clientTokens.list` | Client-Tokens der Umgebung (gekürzt) lesen | lesend | see | Ergebnis + Strom (`client-tokens.changed`) | Umgebung vom Fenster. Nur Name, Hinweis und Zeit, nie das Token |
| `clientTokens.create` | Client-Token mit Namen anlegen | nur Mensch | Besitzer | Ergebnis | Umgebung vom Fenster. A23; der Klartext kommt genau einmal |
| `clientTokens.revoke` | Client-Token widerrufen | nur Mensch | Besitzer | Ergebnis | Umgebung vom Fenster. A23 |

## Nachtrag: Ausgang der offenen Zeilen

Stand: 24. Dezember 2026. Die Zeilen der Tabelle oben bleiben, wie sie erhoben wurden. Hier steht je offener Zeile, was nach den Entscheidungen des Plans gilt.

Lesart: „Ticket“ nennt das Bauticket.

| Eintrag | Frage | Ausgang | Entscheidung | Ticket |
| --- | --- | --- | --- | --- |
| `mcpEndpoint.token` | M2 | Operation, nur der Mensch. Den Klartext des Tokens bekommt nur der Besitzer. | E130 | mcp-server/16 |
| `mcpEndpoint.monitor` | M3 | Operation, nur der Mensch, als Strom. Der Monitor zeigt die Clients aller Ordner. | E130 | mcp-server/16 |
| `agentAccess.decline` | M1 | Operation, nur der Mensch | E130 | mcp-server/17 |
| `agentAccess.revoke` | M1 | Operation, nur der Mensch. Sie beendet auch einen vorab erteilten Zugriff in den Einstellungen. | E130 | mcp-server/17 |
| `agentAccess.revokeAll` | M1 | Operation, nur der Mensch | E130 | mcp-server/17 |

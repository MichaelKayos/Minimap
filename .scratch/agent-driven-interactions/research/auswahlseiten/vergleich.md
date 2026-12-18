# Webrecherche · Interaktive Agentenoberflächen

Stand 15. Dezember 2026. Leitfrage ist, wer eine Seite ausführt und wie eine bestätigte Entscheidung nach einer Unterbrechung zum richtigen Agenten gelangt.

| Quelle | Befund | Konsequenz für Minimap |
| --- | --- | --- |
| [MCP Elicitation, 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/client/elicitation) | Der Client stellt schemaorientierte Formulare dar. Bestätigen, Ablehnen und Abbrechen sind unterschiedliche Ergebnisse. | Vorbild für Quick und die getrennten Endzustände. Die Gestaltung einer Custom-Seite liegt außerhalb des Formularvertrags. |
| [Claude Code und MCP](https://code.claude.com/docs/en/mcp#respond-to-mcp-elicitation-requests) | Das interaktive CLI zeigt Formulare im Terminal und kann URL-Abläufe anbieten. Das Verhalten hängt vom Sitzungstyp ab. | Den realen verwalteten Aufruf untersuchen. Für Minimap bleibt die Darstellung im eigenen Fenster. |
| [MCP Apps](https://apps.extensions.modelcontextprotocol.io/api/documents/overview.html) | Ein kompatibler Host vermittelt zwischen isolierter UI-Ressource und MCP-Server. | Gute Perspektive für Portabilität. Ein eigener Minimap-Server erreicht auch Clients ohne UI-Erweiterung. Ein künftiger Adapter müsste Lebenszyklus und Zustellung separat abbilden. |
| [MCP Tools, 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) | Strukturierte Tool-Ergebnisse können zusätzlich als serialisierter Text geliefert werden. | Ein versionierter Ergebnisumschlag, gleiche Daten in beiden Formen, keine zweite fachliche Antwort. |
| [Codex MCP](https://developers.openai.com/codex/mcp/) | Lokale Server über stdio sind ein unterstützter Transport. | Ein zweiter Provider ist plausibel. Das belegt keine aktive Zustellung an einen bereits beendeten Lauf. |
| [Electron-Sicherheit](https://www.electronjs.org/docs/latest/tutorial/security) und [Prozess-Sandbox](https://www.electronjs.org/docs/latest/tutorial/sandbox) | Preload besitzt auch in der Sandbox besondere Fähigkeiten. Isolierung und schmale Brücken gehören zusammen. | Eigener Gast ohne App-Preload, nur geprüfte Nachrichten. Zugriff und Berechtigungen außerhalb der Agentenseite entscheiden. |
| [Electron webContents](https://www.electronjs.org/docs/latest/api/web-contents) | Der Host kann unter anderem auf fehlende Reaktion, Navigation und Prozessverlust reagieren. | Zustand außerhalb des Gastes halten und Wiederherstellung testen. Eine harte Speichergrenze pro Gast lässt sich daraus nicht ableiten. |

## Lokale Referenzen

Impeccable Live 4.13.2 (reference/live.md) erzeugt Varianten im Browser und reagiert auf Auswahl, Änderungen und Verwerfen. Übernehmen wollen wir die Iteration am konkreten Beispiel. Minimap braucht dafür lokale Versionen und einen Rückweg zur Session ohne vorausgesetzten Dev-Server.

[BrowserHost](../../../../src/main/adapters/electron/browser-host.ts) verwaltet bereits Besitzer, Tab-Lebensdauer und Partitionen über eine Policy. [Studio-MCP](../../../../src/shared/studio/studio-mcp.ts) zeigt den stdio-Weg. Die [Tool-Auswahl](../../../../src/main/adapters/claude-provider/turns.ts) begrenzt erlaubte Server pro Aufruf. Alle drei sind Anknüpfungspunkte, kein Nachweis der Eignung für fremdes JavaScript.

## Vor Umsetzung zu messen

1. Zwei isolierte Test-Sessions mit gleichen Fragetiteln. Antworten in umgekehrter Reihenfolge und einmal nach Transportabbruch. Empfang und doppelte Verarbeitung getrennt prüfen.
2. Gast mit und ohne Verbindung starten, unzulässige Zugriffe prüfen, Gast beenden und aus Checkpoint neu laden. Keine Übernahme von Rechten in die nächste Version.
3. Den gleichen Quick-Auftrag über einen zweiten Provider ausführen. Fähigkeiten für Benachrichtigung, Wiederaufnahme und Tool-Fristen pro Adapter dokumentieren. Diese Versuche sind offen.

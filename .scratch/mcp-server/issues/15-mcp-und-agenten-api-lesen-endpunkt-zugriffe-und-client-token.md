# 15: MCP und Agenten-API lesen: Endpunkt, Zugriffe und Client-Tokens

**What to build:** Der Zustand des MCP-Endpunkts und der lokalen Tür, die MCP-Einträge der Projektdateien mit Diff, die erteilten Zugriffe mit offenen Anfragen und die Client-Tokens eines Ordners sind über Fenster, CLI und MCP lesbar.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68, agenten-zugriff/45, agenten-zugriff/34, app-rahmen/122, app-rahmen/119

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 130, 136, 97, 107

**Anforderungen:** A2, A4, A5

Einträge (6): `mcpEndpoint.state`, `mcpProject.status`, `agentAccess.list`, `agentAccess.preGrants`, `agentDoor.state`, `clientTokens.list`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-mcp-agenten-api.md), Gruppe MC-1. Drei eigene Operationen: `mcpProject.status`, `agentAccess.list`, `clientTokens.list`. `agentApiAccess` als Einstellung, die Rechte trägt, baut app-rahmen/119.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Ein Aufrufer unter der Stufe der Tabelle wird mit einem geschlossenen Grund abgewiesen; keine Antwort enthält ein Geheimnis (Schlüssel, Token).
  - Prüfung: standard · Test je Art von Aufrufer und Stufe · manual
- [ ] Was heute nur als Ereignis antwortet, antwortet als Ergebnis oder als Strom mit Momentaufnahme; ein Paar aus Beobachten und Abbestellen wird ein Strom.
  - Prüfung: standard · Test je betroffener Operation · manual
- [ ] Der Zustand der MCP-Server, die Liste der Client-Tokens und die offenen Anfragen auf Zugriff sind lesbar; kein Tokenwert steht in einer Antwort oder in einem Strom.
  - Prüfung: critical · Test sucht den Wert eines Client-Tokens und des Maschinen-Tokens in jeder Antwort und jedem Strom · manual
- [ ] `mcpEndpoint.state` und `agentDoor.state` gehen in `core.status` auf (agenten-zugriff/34). `agentAccess.preGrants` fällt auf `settings.get` aus app-rahmen/122 und gibt einem anderen Aufrufer als dem Besitzer keinen Wert (E130).
  - Prüfung: critical · Test je Eintrag und Art von Aufrufer · manual
- [ ] `mcpProject.status` schreibt nichts: Nach dem Aufruf sind die Projektdateien unverändert.
  - Prüfung: standard · Test vergleicht den Ordner vor und nach dem Aufruf · manual

## Comments

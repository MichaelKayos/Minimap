# 16: MCP, nur der Mensch: Endpunkt, Tokens, Monitor und Projektdatei

**What to build:** Den MCP-Endpunkt starten und stoppen, das Maschinen-Token lesen und erneuern, den Monitor aller Ordner sehen, Clients trennen, Client-Tokens anlegen und widerrufen und einen MCP-Eintrag in eine Projektdatei schreiben sind Operationen, die das Tor nur vom Fenster annimmt.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, agenten-zugriff/44, workflow-board/68, 15, agenten-zugriff/45

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 87, 130, 136, 97, 107

**Anforderungen:** A2, A4, A23

Einträge (9): `mcpEndpoint.start`, `mcpEndpoint.stop`, `mcpEndpoint.token`, `mcpEndpoint.renewToken`, `mcpEndpoint.monitor`, `mcpEndpoint.disconnect`, `mcpProject.apply`, `clientTokens.create`, `clientTokens.revoke`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-mcp-agenten-api.md), Gruppe MC-2. `clientTokens.create` und `clientTokens.revoke` baut schon agenten-zugriff/44 als Operationen mit Merkmal; hier zeigt die Route darauf. Port und „Mit der App starten“ des Endpunkts und die Schalter der MCP-Server sind Einstellungen, die Rechte tragen, und laufen über `settings.set` (app-rahmen/122). Der Bereich hat keine rein schreibende Gruppe; dieses Ticket trägt darum die Nummer des früheren Tickets „schreibend im Katalog“.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation trägt das Merkmal „nur der Mensch“: Das Tor nimmt sie nur von `owner` an und weist jeden anderen Aufrufer ab, auch mit `control`.
  - Prüfung: critical · Test je Operation und je Art von Aufrufer · manual
- [ ] Was heute nur als Ereignis antwortet, antwortet als Ergebnis oder als Strom mit Momentaufnahme; ein Paar aus Beobachten und Abbestellen wird ein Strom.
  - Prüfung: standard · Test je betroffener Operation · manual
- [ ] `mcpProject.apply` bleibt eine Handlung auf Klick im Fenster (ADR `0028-eigene-eintraege-in-projektdateien-von-agenten`): Sie schreibt oder entfernt genau den Eintrag, den `mcpProject.status` als Diff zeigt, und sonst nichts in der Datei.
  - Prüfung: critical · Test vergleicht Diff und Ergebnis; Test je Art von Aufrufer · manual
- [ ] Den Klartext eines Tokens bekommt nur der Besitzer: von `mcpEndpoint.token` und genau einmal von `clientTokens.create`. Kein Strom, Ereignis, Journal oder Protokoll enthält ihn.
  - Prüfung: critical · Test sucht den Tokenwert in Strömen, Ereignissen, Journal und Protokoll · manual
- [ ] `mcpEndpoint.monitor` ist ein Strom nur für den Besitzer, weil er die Clients aller Ordner zeigt (E130); `mcpEndpoint.disconnect` trennt auch die Clients anderer Ordner.
  - Prüfung: standard · Test je Art von Aufrufer; Test mit Clients aus zwei Ordnern · manual

## Comments

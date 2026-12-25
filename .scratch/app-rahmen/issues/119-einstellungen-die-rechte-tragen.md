# 119: Einstellungen, die Rechte tragen

**What to build:** Eine Einstellung mit dem Merkmal „trägt Rechte“ schreibt nur der Besitzer, und bei einem unlesbaren Wert gilt ihr strengster Wert, bei jeder Geltung. Gilt sie je Ordner, liegt sie im Profil je Ordner, nie im Projekt.

**Type:** task

**Blocked by:** 118, 116, agenten-zugriff/43

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 7 · Entscheidungen 88, 106, 132, 133, 135

**Anforderungen:** A14, A23, A28

Dieses Ticket baut die Regel der Schicht und prüft sie an Definitionen unter `fixtures/`. Die Liste füllen die Tickets, die Definitionen bringen: 133, 137, 138, 139, 140 und erweiterungen/94. Register von Erteilungen liegen außerhalb der Schicht (143, E136).

## Abnahmekriterien

- [ ] Das Merkmal tragen die Schlüssel aus E88 (`agentApiAccess`, die Schalter der MCP-Server, `ollamaMcpServers`, `pluginSwitches`, Entwicklungsmodus, Fernzugriff) und aus E132; die Liste steht als Daten neben dem Test. Eine Definition, deren Schlüssel auf der Liste steht, scheitert ohne Merkmal oder ohne strengsten Wert.
  - Prüfung: critical · Regeltest gegen die Liste, mit gutem und schlechtem Fall unter `fixtures/` · manual
- [ ] Ein Wert aus dem Projektordner unter `.minimap/` wird für einen Schlüssel mit Merkmal nie gelesen.
  - Prüfung: critical · Test: Datei im Projekt mit einem solchen Schlüssel bleibt ohne Wirkung · manual
- [ ] Schreiben nimmt die Schicht nur von einem Aufrufer der Art `owner` an; jeder andere bekommt `not-allowed`.
  - Prüfung: critical · Test je Art von Aufrufer · manual
- [ ] Ist ein Wert unlesbar oder ungültig, startet nichts ohne Klick, und kein Agent, Client, Server und keine Nutzer-Erweiterung bekommt Zugang; was der Nutzer selbst im Fenster startet, bleibt möglich. Das Fenster zeigt den Zustand als Wort (E133).
  - Prüfung: critical · Test mit Definitionen unter `fixtures/`: Schalter, Liste und Wert je Ordner, je mit beschädigtem Wert; Komponententest für das Wort · manual

## Comments

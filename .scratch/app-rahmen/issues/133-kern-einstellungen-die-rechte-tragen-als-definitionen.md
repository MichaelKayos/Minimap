# 133: Kern-Einstellungen, die Rechte tragen, als Definitionen

**What to build:** Die neun Schlüssel aus `settings.json`, die Rechte tragen, werden Definitionen mit Merkmal und strengstem Wert; die drei je Ordner ziehen ins Profil je Ordner.

**Type:** task

**Blocked by:** 120, 119, 123

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 7 · Entscheidungen 88, 132, 133, 134, 135

**Anforderungen:** A14, A23, A28

Zeilen der Einordnung (9 von 67): `markdownImageAccess`, `pluginSwitches`, `mcpEndpointAutoStart`, `mcpServerExtensions`, `mcpServerInbox`, `mcpServerMinimap`, `agentApiAccess`, `ollamaMcpServers`, `ollamaFolderMcpServers`. Tabelle: [Einordnung der Profildateien](../../architecture/research/einordnung/d-profildateien.md).

## Abnahmekriterien

- [ ] Jeder der neun Schlüssel hat eine Definition mit dem Merkmal „trägt Rechte“ und einem strengsten Wert: kein Host, kein Zugriff, kein fremder Server, Schalter aus.
  - Prüfung: critical · Regeltest aus 119 mit diesen neun auf der Liste · manual
- [ ] `markdownImageAccess`, `agentApiAccess` und `ollamaFolderMcpServers` haben Geltung `folder` mit „lokal“.
  - Prüfung: critical · Test: Eine Datei im Projekt mit einem dieser Schlüssel bleibt ohne Wirkung · manual
- [ ] `mcpServerExtensions`, `mcpServerInbox` und `mcpServerMinimap` behalten für neue Profile die Vorgabe `true`; ist ihr Wert unlesbar, gilt `false`, und das Fenster zeigt „Server aus“ als Wort (E133).
  - Prüfung: critical · Test je Schalter mit beschädigtem Wert; Komponententest für das Wort · manual
- [ ] Ist `pluginSwitches` unlesbar, ist jede Nutzer-Erweiterung aus; eine Kern-Erweiterung gilt nach ihrem `defaultSwitch` (E133).
  - Prüfung: critical · Test mit beschädigtem Wert und je einer Erweiterung beider Arten · manual
- [ ] Die Umgebungsvariablen in `ollamaMcpServers[].env` und `ollamaFolderMcpServers[].env` sind Werte der Art `secret`; derselbe Schritt bringt sie mit dem Baustein aus 123 in den Schlüsselbund, ein Klartext in der neuen Ablage entsteht nie.
  - Prüfung: critical · Test mit einem Profil alter Form: kein Klartext nach dem Umzug · manual
- [ ] Der Umzug ist ein Schritt des Mechanismus aus 120, mit Sicherung der alten Datei; kein Wert geht verloren, und ein zweiter Lauf ändert nichts (A28).
  - Prüfung: critical · Test mit einem Profil alter Form unter `fixtures/`: Werte vor und nach dem Umzug gleich, zweiter Lauf ohne Änderung · manual

## Comments

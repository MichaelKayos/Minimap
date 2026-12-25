# 45: Journal der Erteilungen

**What to build:** Der Kern schreibt jede Erteilung, jede Hebung und jedes Ende einer Stufe und jedes Anlegen und Widerrufen eines Tokens in ein Journal im Profil; das Fenster zeigt es.

**Type:** task

**Blocked by:** 43, workflow-board/67

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 3 · Entscheidungen 84

**Anforderungen:** A11, A23, A28

Das Journal macht eine erschlichene Stufe sichtbar; es verhindert sie nicht (E84). Client-Tokens und das Register der Zugriffe hat Pull Request #351 nicht geändert. Die Operation zum Lesen steht im Katalog des Kerns (E146). Geteilte Dateien: `src/shared/agent-api/kernel-operations.ts`, `src/main/agent-api/handlers.ts` und die Zeile `AGENT_API_VERSION` in `src/shared/agent-api/define-operation.ts` (eine neue Operation erhöht die Nebennummer) mit 34, 39, 42, 44 und workflow-board/67. Reihenfolge der Schreiber an diesen Dateien, als Blocker gesetzt: 34, 39, workflow-board/67, 45, 44, 42. Der Blocker workflow-board/67 steht nur für diese Reihenfolge; das Merkmal „nur der Mensch“ kommt aus 40.

## Abnahmekriterien

- [ ] Jeder Weg schreibt einen Eintrag mit Zeit, Halter, Ordner, Stufe und Weg: die Karte im Fenster, die Einstellungen (`agentApiAccess`), `minimap token create --level see` und die Rückfrage am Terminal.
  - Prüfung: critical · Test je Weg · manual
- [ ] Beim Start gleicht der Kern `agentApiAccess` mit dem Journal ab: Eine Erteilung in der Datei ohne Zeile im Journal wird als „außerhalb von Minimap geändert“ eingetragen und im Fenster als Wort gezeigt. Der Abgleich liest auch die gedrehten Dateien des Journals; sonst gälte eine ehrliche Erteilung nach dem Drehen als fremd.
  - Prüfung: review · Test mit einer von Hand geänderten Datei · manual
- [ ] Das Journal wird nur angehängt, hat eine Grenze für seine Größe und wandert nur vorwärts (A28).
  - Prüfung: standard · Test: Drehen der Datei bei der Grenze, alte Datei bleibt · manual
- [ ] Das Lesen des Journals ist eine Operation mit dem Merkmal „nur der Mensch“.
  - Prüfung: standard · Unit-Test am Eintrag; die Abweisung am Tor prüft 44, das nach diesem Ticket läuft · manual

## Comments

- 2026-12-25 (agenten-zugriff/31): `minimap token grant` ist ein weiterer Weg, der eine Stufe erteilt (ADR `0059-kern-ohne-fenster-mit-lokaler-tuer`). Kriterium 1 zählt ihn nicht auf; auch er schreibt einen Eintrag ins Journal.

# 57: Rechtevorschläge pro Rolle prüfen

**What to build:** Biete eine zugängliche Matrix mit Rolle, Ressource und vorgeschlagener Aktion an. Die Matrix dient ausschließlich der Planung.

**Type:** task

**Blocked by:** 10, 37, 42

**Status:** needs-triage

Plan: [E11, Q85](../specs/entscheidungen.md) · [Fachregeln](../specs/komponenten.md) · [Auftrag 57](../specs/uebergabe.md#auftrag-57) · [Prüfwege](../prototype/auswahlseiten/index.html#access) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs access` aus dem Projektordner. Die Produktprüfung nutzt lokale Fixtures und Test-Provider. Keine Importe aus .scratch im Produktcode. Registriere den Typ mit Eingabeschema, Antwortvertrag und Fehlerfällen für get_docs.

## Abnahmekriterien

- [ ] Jedes Feld hat eine eindeutige Beschriftung mit Rolle und Ressource. Vorgabe ist kein Zugriff. Sortieren erhält alle IDs.
- [ ] Im Beispieldatensatz verlangt der Zugriff von Gästen auf Rohdaten eine Begründung. Fehlende, doppelte und fremde Zellen werden abgelehnt.
- [ ] Das Ereignis enthält nur bestätigte Vorschläge. Ein Test belegt unveränderte tatsächliche Rechte und unveränderte Provider-Konfiguration.

## Comments

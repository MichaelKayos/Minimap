# 52: Architektur prüfen und Befunde übergeben

**What to build:** Verbinde beide Kurztypen mit der Kataloghilfe. Bereite aus einer autorisierten Projektkopie eine belegte Modellsicht vor und übergib gewählte Hinweise als Auftrag.

**Type:** task

**Blocked by:** 24, 31, 46, 48, 51

**Status:** needs-triage

Plan: [E9–10](../specs/entscheidungen.md) · [Zielbild](../specs/gestaltung-c4.md) · [MCP-Kurzformat](../specs/mcp/README.md) · [Auftrag 52](../specs/uebergabe.md#auftrag-52) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Nutze die vorhandenen Katalog-, Export- und Berichtspfade. Automatische Analyse im Test nur gegen eine freigegebene lokale Kopie mit vorgegebenen Belegen. Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs architecture`. Das Beispiel ist eine Prüfhilfe, keine Laufzeitabhängigkeit.

## Abnahmekriterien

- [ ] Ein Fixture mit bekannter Revision trennt belegte Elemente, Annahmen und ungeprüfte Pfade. Erreichbarkeit in beiden Richtungen ist kein Laufzeitnachweis.
- [ ] Der Nutzer kann Hinweise auswählen, kommentieren und den Auftrag prüfen. Nur bestätigte Befunde mit stabilen IDs und Revision werden übertragen. Kein stiller Ticket- oder Projektzugriff.
- [ ] SVG, Modell-JSON und Offline-Bericht sind ohne aktive Zugänge lesbar. Die 13 Basistypen einschließlich style und architecture werden gegen get_docs, Chat und Terminal-Link geprüft, inklusive Fehler- und Abbruchfällen.
- [ ] Die Prüfung unterscheidet fehlende und veraltete Belege. Ein Auftrag enthält Revision, Sicht, bestätigte Befunde und Text. Eine erneut empfangene Bestätigung erzeugt keinen zweiten Auftrag.

## Comments

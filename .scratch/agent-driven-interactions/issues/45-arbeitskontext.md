# 45: Quellen, Fehler und Übergabe strukturiert erfassen

**What to build:** Registriere sources, bug und handoff über die vorhandenen Auswahl- und Textfelder. Halte die drei Antworten getrennt und übernimm ausschließlich die ausdrücklich geprüften Felder.

**Type:** task

**Blocked by:** 11, 42

**Status:** needs-triage

Plan: [Q17, Q26, Q38, E7–8, Q84](../specs/entscheidungen.md) · [MCP-Kurzformat](../specs/mcp/README.md) · [Clickdummy](../prototype/auswahlseiten/README.md#alltagskomponenten-ausprobieren) · [Auftrag 45](../specs/uebergabe.md#auftrag-45) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Nur die Eingaben, Validierung und v1-Antworten umsetzen. Dateikopien, Agent Inbox und Dokumentübernahme verbleiben in 19, 21 und 38.

Beispielaufruf aus dem Projektordner mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs sources`. Die Beispiele ergänzen die Produkt- und Negativtests.

## Abnahmekriterien

- [ ] sources verlangt mindestens eine angebotene, eindeutige ID. Die Rückgabe sourceIds enthält weder Pfade und Inhalte noch die Namen nicht gewählter Quellen. Veraltete und fremde IDs scheitern vor Zustellung.
- [ ] bug benötigt eine gültige platformId sowie nichtleere steps, expected und actual. Mehrzeilige Schritte bleiben erhalten. Befehle und HTML in Eingaben werden als Text dargestellt und niemals ausgeführt.
- [ ] handoff verlangt result, next und owner. open darf leer sein. Ein eingetragener Name bewirkt keine Empfängerfreigabe. Nur der anfragende Agent erhält den bestätigten Entwurf.
- [ ] Komponententests prüfen Vorschau, Ändern, Abbruch, Sessionwechsel und doppelte Bestätigung für die drei Typen. Keine Datei-, Netzwerk- oder Nachrichtenaktion an Dritte.

## Comments

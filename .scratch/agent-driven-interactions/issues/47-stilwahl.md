# 47: Stilrichtungen vergleichen und kombinieren

**What to build:** Rendere style mit identischen Beispieldaten, stabilen Richtungs-IDs und unabhängigen Entwürfen je Variante.

**Type:** task

**Blocked by:** 36, 42

**Status:** needs-triage

Plan: [E9](../specs/entscheidungen.md) · [Zielbild](../specs/gestaltung-c4.md) · [MCP-Kurzformat](../specs/mcp/README.md) · [Auftrag 47](../specs/uebergabe.md#auftrag-47) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Nur benannte Optionen und lokale Beispieldaten verwenden. Die Wahl ist eine Stilpräferenz ohne Schreibrechte. Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs style`. Das Beispiel ist eine Prüfhilfe, keine Laufzeitabhängigkeit.

## Abnahmekriterien

- [ ] Drei Richtungen unterscheiden sich bei gleichem Inhalt in Aufbau, Farbwelt, Schrift und Abständen. Tastatur und schmale Ansicht bleiben nutzbar.
- [ ] Fixierte Eigenschaften bleiben bei Richtungswechsel und neuem Vorschlag erhalten. Gemerkter Stand und aktueller Entwurf lassen sich vergleichen.
- [ ] Keine Übermittlung beim Wechsel. Die Vorschau zeigt gewählte Eigenschaften, Fixierungen und den Bezug des Kommentars vor dem Senden.
- [ ] Ein Test fixiert die Farbwelt, wechselt die Richtung, prüft die unveränderte Farbe und löst die Fixierung. Die Nachricht enthält keine CSS- oder Skriptausführung.

## Comments

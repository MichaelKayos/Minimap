# 50: C4-Ansichten navigieren und erklären

**What to build:** Rendere alle sieben Sichttypen mit Beschriftungen, Gruppierung nach Grenzen, Quellbelegen und tastaturbedienbarer Textalternative.

**Type:** task

**Blocked by:** 37, 49

**Status:** needs-triage

Plan: [E10](../specs/entscheidungen.md) · [Zielbild](../specs/gestaltung-c4.md) · [MCP-Kurzformat](../specs/mcp/README.md) · [Auftrag 50](../specs/uebergabe.md#auftrag-50) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Rendere ein geprüftes Modell mit festem Quellstand. Verzichte im Test auf Netzwerk, echte Agenten und externe Ressourcen. Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs architecture`. Das Beispiel ist eine Prüfhilfe, keine Laufzeitabhängigkeit.

## Abnahmekriterien

- [ ] Vom Kontext gelangt der Nutzer durch drei Ebenen und mit korrektem Rücksprung zur Ausgangssicht. Auswahl und Zoom bleiben getrennt von Modelldaten.
- [ ] Titel, Elementtyp, Verantwortung, Technik, Richtung, Verbindungsaktion und Legende bleiben lesbar. Ein Layouttest deckt überlappende Kanten und lange Namen ab.
- [ ] Landschaft, Instanzen je Umgebung und geordneter Ablauf verweisen auf stabile IDs. Quellenlose Angaben sind markiert. Navigation übermittelt keine Entscheidung.
- [ ] Eine Tastaturprüfung navigiert vom Kontext über Container und Komponenten zum Code und zurück. Die Textalternative enthält dieselben gerichteten Verbindungen und Namen.

## Comments

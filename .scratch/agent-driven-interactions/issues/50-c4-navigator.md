---
stage: verify
---

# 50: C4-Ansichten navigieren und erklären

**What to build:** Rendere alle sieben Sichttypen mit Beschriftungen, Gruppierung nach Grenzen, Quellbelegen und tastaturbedienbarer Textalternative.

**Type:** task

**Blocked by:** 37, 49

**Status:** needs-triage

Plan: [E10](../specs/entscheidungen.md) · [Zielbild](../specs/gestaltung-c4.md) · [MCP-Kurzformat](../specs/mcp/README.md) · [Auftrag 50](../specs/uebergabe.md#auftrag-50) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Rendere ein geprüftes Modell mit festem Quellstand. Verzichte im Test auf Netzwerk, echte Agenten und externe Ressourcen. Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs architecture`. Das Beispiel ist eine Prüfhilfe, keine Laufzeitabhängigkeit.

## Abnahmekriterien

- [x] Vom Kontext gelangt der Nutzer durch drei Ebenen und mit korrektem Rücksprung zur Ausgangssicht. Auswahl und Zoom bleiben getrennt von Modelldaten.
- [x] Titel, Elementtyp, Verantwortung, Technik, Richtung, Verbindungsaktion und Legende bleiben lesbar. Ein Layouttest deckt überlappende Kanten und lange Namen ab.
- [x] Landschaft, Instanzen je Umgebung und geordneter Ablauf verweisen auf stabile IDs. Quellenlose Angaben sind markiert. Navigation übermittelt keine Entscheidung.
- [x] Eine Tastaturprüfung navigiert vom Kontext über Container und Komponenten zum Code und zurück. Die Textalternative enthält dieselben gerichteten Verbindungen und Namen.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `tests/unit/renderer/src/interactions/c4-navigation.node.test.ts:21`, `:59`, `tests/unit/renderer/src/components/interactions/ArchitectureBlock.test.ts:214`. 3 `ArchitectureBlock.test.ts:93`, `:113`, `:137` (quellenlos als „Annahme“), Navigation übermittelt nichts; das Fixture hat nur eine Umgebung. 4 Tastatur vom Kontext bis Code und zurück, Textalternative mit denselben gerichteten Verbindungen (`ArchitectureBlock.test.ts:66`, `:113`). Offen: 2 Layouttest für überlappende Kanten und lange Namen (`tests/unit/shared/interactions/c4/layout.test.ts:114`), Legende (`ArchitectureBlock.test.ts:151`) und Titel/Richtung/Aktion sind belegt; dass Elementtyp, Verantwortung und Technik im Element lesbar sind, rendert `C4Diagram.vue:119-126`, prüft aber kein Test. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.

- 2026-12-21, Nachtrag: Kriterium 2 erfüllt (Elementart, Name, Technik und Verantwortung im Element: `tests/unit/renderer/src/components/interactions/ArchitectureBlock.test.ts:137`).

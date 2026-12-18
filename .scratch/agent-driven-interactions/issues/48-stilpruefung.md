# 48: Zustände testen und Designregeln übergeben

**What to build:** Ergänze die Stilauswahl um Prüfszenarien, Referenzen, Versionsvergleich und Übergabe eines ausgewählten Stands.

**Type:** task

**Blocked by:** 47, 17, 20

**Status:** needs-triage

Plan: [E9](../specs/entscheidungen.md) · [Zielbild](../specs/gestaltung-c4.md) · [MCP-Kurzformat](../specs/mcp/README.md) · [Auftrag 48](../specs/uebergabe.md#auftrag-48) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Nutze feste Viewports, lokal geladene Schriften und den kontrollierten Übergabeweg aus 20. Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs style`. Das Beispiel ist eine Prüfhilfe, keine Laufzeitabhängigkeit.

## Abnahmekriterien

- [ ] Tests prüfen schmale und breite Fläche für Normal-, Leer-, Lade-, Fehlerzustand und lange Texte. Kontrast und Überlauf nennen Messumfang und Grenzen.
- [ ] Eine Änderung zeigt die Unterschiede zur Basis und die betroffenen Bereiche. Wiederherstellung erzeugt einen nachvollziehbaren neuen Stand.
- [ ] Ein DESIGN.md-Entwurf enthält keine fremden Rechte. Übergabe an Studio oder Projekt erst nach eigener Vorschau und Bestätigung. Abbruch lässt bestehende Dateien unverändert.
- [ ] Eine neue Variante darf fixierte Eigenschaften nicht ändern. Ein Test vergleicht den gemerkten Stand vor und nach Rückkehr und prüft den Änderungsentwurf ohne echte Projektdatei.

## Comments

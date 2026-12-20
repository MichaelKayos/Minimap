# 73: Die Kopie eines Agenten verweist auf die Agenten-API von Minimap

**What to build:** Der Absatz der Herkunft in der Kopie (G10) sagt zusätzlich, wie ein Agent außerhalb der App Minimap nutzt, wenn es läuft (CLI `minimap …` oder MCP), sobald die Agenten-API gemergt ist.

**Type:** feature

**Blocked by:** 70, agenten-zugriff/14, agenten-zugriff/16

**Status:** needs-info — wartet auf die Agenten-API (Session agent-control)

[Spec](../specs/agenten-nach-aussen.md) · [ADR 0041](../../../docs/adr/0041-eigene-agenten-dateien-fuer-minimap-agenten.md)

## Abnahmekriterien

- [ ] Der Absatz nennt den Weg zur API aus dem Katalog, ohne Rechte zu erteilen; Kopien ohne laufendes Minimap bleiben brauchbar.
- [ ] Bestehende Kopien werden dadurch *veraltet*, nicht still neu geschrieben.

## Comments

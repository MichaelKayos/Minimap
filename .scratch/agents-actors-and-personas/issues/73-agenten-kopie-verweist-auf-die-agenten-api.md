# 73: Die Kopie eines Agenten verweist auf die Agenten-API von Minimap

**What to build:** Der Absatz der Herkunft in der Kopie (G10) sagt zusätzlich, wie ein Agent außerhalb der App Minimap nutzt, wenn es läuft (CLI `minimap …` oder MCP), sobald die Agenten-API gemergt ist.

**Type:** task

**Blocked by:** 70, agenten-zugriff/14, agenten-zugriff/16

**Status:** needs-info — wartet auf die Agenten-API (Session agent-control)

Plan: [Agenten nach außen](../specs/agenten-nach-aussen.md) · G10 · Katalog des Absatzes aus 69

[Spec](../specs/agenten-nach-aussen.md) · [ADR 0041](../../../docs/adr/0041-eigene-agenten-dateien-fuer-minimap-agenten.md)

## Abnahmekriterien

- [ ] Der Absatz nennt den Weg zur API aus dem Katalog, ohne Rechte zu erteilen; Kopien ohne laufendes Minimap bleiben brauchbar.
  - Prüfung: standard · Unit-Test des Absatzes · manual
- [ ] Bestehende Kopien werden dadurch *veraltet*, nicht still neu geschrieben.
  - Prüfung: standard · Unit-Test · manual

## Comments

20.12.2026 · Braucht noch: die gemergte Agenten-API (agenten-zugriff/14 und /16, Session agent-control), damit der Absatz echte Befehle nennt. Bis dahin auf keinem Zweig dieser Checkout.

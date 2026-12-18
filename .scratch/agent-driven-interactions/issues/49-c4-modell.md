# 49: C4-Modell und Sichten validieren

**What to build:** Definiere versionierte C4-Elemente, Grenzen, Beziehungen und sieben Sichttypen als validierte Daten in shared. Nutze das Beispiel architecture als Referenz.

**Type:** task

**Blocked by:** 01, 42

**Status:** needs-triage

Plan: [E10](../specs/entscheidungen.md) · [Zielbild](../specs/gestaltung-c4.md) · [MCP-Kurzformat](../specs/mcp/README.md) · [Auftrag 49](../specs/uebergabe.md#auftrag-49) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Überführe Modell und Negativfälle als reine Fachlogik in shared. Keine Render- oder Git-Abhängigkeit. Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs architecture`. Das Beispiel ist eine Prüfhilfe, keine Laufzeitabhängigkeit.

## Abnahmekriterien

- [ ] Alle vier Ebenen und drei ergänzenden Sichten lassen sich aus einem Modell auflösen. Instanzen referenzieren bestehende Systeme oder Container.
- [ ] Negative Tests für doppelte IDs, falsche Ebenen, fehlende Technik, Kreis in Eltern, unsichtbare Kantenenden, ungültige Quelle und unvollständiges Deployment.
- [ ] Dynamische Schritte dürfen Beziehungen wiederverwenden. Ein fachlicher Zyklus erzeugt einen Hinweis. Ungültige Änderungen lassen das vorige Modell erhalten.
- [ ] Ein Roundtrip hält stabile IDs und die Reihenfolge dynamischer Schritte. Testdaten enthalten falschen Geltungsbereich, Instanz ohne referenzierten Container und Kreis in Deployment-Knoten.

## Comments

# 44: Matrix und Sammelreview bereitstellen

**What to build:** Implementiere matrix und batch über die Typregistrierung aus 42. Trenne berechnete Rangfolge, persönliche Wahl und bestätigte Entscheidungen. Nutze die Datensichten aus 37.

**Type:** task

**Blocked by:** 37, 42

**Status:** needs-triage

Plan: [Q14, Q38, Q55, E7–8, Q84](../specs/entscheidungen.md) · [MCP-Kurzformat](../specs/mcp/README.md) · [Clickdummy](../prototype/auswahlseiten/README.md#alltagskomponenten-ausprobieren) · [Auftrag 44](../specs/uebergabe.md#auftrag-44) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Reine Rechentests und bedienbare Komponenten mit lokalen Beispielen. Das Ergebnis beschreibt eine Absicht. Bestehende Review- und Freigabewege bleiben zuständig.

Beispielaufruf aus dem Projektordner mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs matrix`. Die Beispiele ergänzen die Produkt- und Negativtests.

## Abnahmekriterien

- [ ] Gewichtete Summe geteilt durch die Summe der Gewichte. Bei den Beispielgewichten 2, 4, 3 ergibt der Pilot 35/9. Nur die Anzeige rundet auf zwei Stellen. Bei Gleichstand bleibt die Eingabereihenfolge erhalten.
- [ ] Alle Gewichte null, ungleiche Vektorlängen, unbekannte IDs und Werte außerhalb 0–5 scheitern. Ein einzelnes Nullgewicht ist erlaubt. Neusortierung setzt und ändert keine Auswahl.
- [ ] matrix liefert variantId und genau ein Gewicht je Kriterien-ID. Der Nutzer darf ausdrücklich eine niedriger bewertete Alternative wählen. Die Vorschau zeigt seine Wahl.
- [ ] batch gibt pro angebotener ID genau einmal accept, defer oder reject zurück. Ein fehlender oder doppelter Eintrag verhindert den Versand. Eine Änderung der Anzeige-Reihenfolge ändert keine Zuordnung. Kein Eintrag schreibt Dateien.

## Comments

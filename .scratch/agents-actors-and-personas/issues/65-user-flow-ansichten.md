# 65: User Flows am Feature prüfen und mehrere Wege durchspielen

**What to build:** Können Beteiligte einen Flow aus einer Auswahl ableiten, die Herkunft der Schritte nachvollziehen und an einer Entscheidung die Folgen der verschiedenen Wege erkennen?

**Type:** prototype

**Status:** needs-info

[Feature-Arbeitsfläche](64-feature-arbeitsflaeche.md) · [Board-Initiative](44-initiative-am-board.md) · [Demos](../../design-studio/prototype/produktstudio-gesamt/README.md#drei-interaktive-flow-demos)

## Abnahmekriterien

- [ ] Die Feature-Übersicht nennt Ziel, Schritte und alternative Wege und öffnet die visuelle Darstellung. Von dort führt ein Rückweg zum selben Feature.
- [ ] Der Ablauf zeigt Einstieg, Systemreaktion, Entscheidung und benannte Ausgänge. Die Auswahl eines Knotens zeigt die zugehörigen Details.
- [ ] Der Test markiert den aktuellen Knoten und den gewählten Weg auch in Worten. Eine neue Entscheidung lässt sich mit denselben Ausgangsdaten prüfen. Ein Neustart setzt die Eingaben zurück.
- [ ] Die Beispiele prüfen Doppelscan und fehlende Bestätigung, ungespeicherte Dateiänderungen sowie Leselink, Kopie und Ablauf eines Warenkorb-Links.
- [ ] Vor der Übernahme einer Board-Auswahl sind Ziel, Schritte und Reihenfolge editierbar. Der Rückweg zur Ausgangsnotiz bleibt nach dem Sortieren erhalten. Die Übergabe startet keine Automation.

## Offene Entscheidungen vor der App-Umsetzung

- Welche Schritte und Ausgänge gehören zu einer freigegebenen Version, wenn ein anderer Testweg gewählt wurde?
- Wie übernimmt die App gemeinsame stabile IDs für Feature, Board, Platzierung, Schritt und Revision? Wie werden veraltete oder entfernte Quellen behandelt?

## Comments

17.12.2026 · Abstimmung mit der Session „Whiteboards-Epic konsolidieren“, Stand 3ad0d41b0, [PR 79](https://github.com/MichaelKayos/Minimap/pull/79). Die Browserprobe erprobt die drei Verzweigungen pro Demo. Frei gezeichnete Graphen und der gemeinsame Speicher der beiden Bereiche sind noch offen.

17.12.2026 · Eigene Ausgänge und Rücksprünge sind im [Editor für Verzweigungen](66-flow-verzweigungen.md) erprobbar. Eine neue Fassung umfasst im Entwurf den gesamten Ablauf. Der Testverlauf bleibt davon getrennt.

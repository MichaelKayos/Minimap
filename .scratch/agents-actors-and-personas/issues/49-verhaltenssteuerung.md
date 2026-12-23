# 49: Ereignisregeln, Behavior Trees und GOAP vergleichen

**What to build:** Wann verbessert eine zusätzliche Planungsschicht die Zusammenarbeit gegenüber einfachen Ereignisregeln?

**Type:** research

**Status:** needs-info

[Entscheidungen](../spec.md) K2, K3, K4 · [Entwurf](../specs/zusammenarbeit.md) · [Ausgangspunkt im Clickdummy](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#board) · [Modi im Workshop](44-initiative-am-board.md)

## Versuch

Dieselbe aufgezeichnete Folge aus Auswahl, Zielwechsel, Rückfrage, abgelehntem Vorschlag und Rechteentzug für alle Ansätze verwenden.

## Abnahmekriterien

- [ ] Auslöser, erlaubte Aktion, Modellauftrag und Prüfung der Antwort sind getrennt. Die Wiederholung nutzt aufgezeichnete Antworten und zeigt dieselben Freigabeentscheidungen.
- [ ] Fehlaktionen, Unterbrechungen, Modellaufrufe und Reaktionszeit werden verglichen. Eine Empfehlung dokumentiert auch Gründe, bei einfachen Regeln zu bleiben.
- [ ] Ergebnis mit Gegenbeispiel und verbleibender Frage im Plan festhalten. Eine entschiedene Umsetzung erhält ein eigenes Bauticket.

## Comments

16.12.2026 · Aus der Produktstudio-Discovery übernommen. Die Entscheidung steht noch aus.

16.12.2026 · Drei parallele Literaturrecherchen und eine ausführbare Vorprobe liegen vor. Acht Tests der einfachen Regeln bestanden. Der praktische Vergleich von Behavior Trees, GOAP und Ereignisregeln steht noch aus. [Software-Design](../specs/agent-runtime.md) · [Vergleich](../research/agent-runtime/vergleich.md) · [Agents](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#agents)

16.12.2026 · G13 legt den visuellen Behavior Tree als Bedienoberfläche fest. Eine ausführbare Browserprobe zeigt die Auswahl nach Ast und Ziel. Die Wahl der Laufzeit ist noch offen. [Prüfweg 58](58-agent-editor.md)

- 2026-12-20: Entschieden in M2 ([Minimap-Agenten](../specs/minimap-agenten.md)): Behavior Tree aus Daten mit festem Knotensatz, kein GOAP. Den praktischen Vergleich mit Ereignisregeln übernimmt der Spike [70](70-spike-takt-und-nachspielen.md).

# 49: Ereignisregeln, Behavior Trees und GOAP vergleichen

**What to build:** Wann verbessert eine zusätzliche Planungsschicht die Zusammenarbeit gegenüber einfachen Ereignisregeln?

**Type:** research

**Status:** needs-info — entschieden in M2, weiter im Spike 70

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

19.12.2026 · [agent-harness/02](../../agent-harness/issues/02-waehlen-statt-lenken.md) hat Auswahl, Zielwechsel, Rückfrage, abgelehnten Vorschlag und Rechteentzug auf Papier mit „Wählen statt Lenken“ durchgespielt; der Nutzer hat den Grundsatz verbindlich gemacht. Der Vergleich hier läuft innerhalb dieses Aktionsraums (Auftrag, Agent, Rolle, Ausschnitt, Grenzen nur enger, Zeitpunkt); Freigaben und Inhalte eines Turns bleiben draußen. Der Vorprobe fehlen die Ereignisse „Auswahl geändert“ und „Ziel geändert“. [Ergebnis](../../agent-harness/research/waehlen/ergebnis.md)

- 2026-12-20, Triage: `ready-for-agent` (Recherche). Grund: Der Nutzer plant das Verhaltensmodell für die Akteure am Board innerhalb der nächsten zwei Monate; der Vergleich soll vorher stehen.
- 2026-12-20 · Abgrenzung zu agenten-zugriff (#280): Baum statt GOAP ist dort in M2 entschieden (`.scratch/agents-actors-and-personas/specs/minimap-agenten.md`); der Vergleich mit Ereignisregeln läuft im Spike 70. Status nach dem Grilling 69 setzen.
- 2026-12-20: Entschieden in M2 ([Minimap-Agenten](../specs/minimap-agenten.md)): Behavior Tree aus Daten mit festem Knotensatz, kein GOAP. Den praktischen Vergleich mit Ereignisregeln übernimmt der Spike [70](70-spike-takt-und-nachspielen.md).
- 2026-12-23: Aus `ready-for-agent` genommen, wie auf `main`. Der Vergleich ist durch M2 der [Minimap-Agenten](../specs/minimap-agenten.md) zugunsten des Behavior Trees entschieden, die Triage vom 20. Dezember ist überholt. Ereignisregeln und Fälle prüft der Spike [70](70-spike-takt-und-nachspielen.md). Hier ist nichts mehr zu bauen; schließen kann der Nutzer.

# 48: Weiterarbeit und Stopp bei Abwesenheit festlegen

**What to build:** Welche Schritte darf ein Actor nach dem Verlassen einer Sitzung noch ausführen?

**Type:** grilling

**Status:** needs-info

[Entscheidungen](../spec.md) K2, K3 · [Entwurf](../specs/zusammenarbeit.md) · [Ausgangspunkt im Clickdummy](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#actors)

## Versuch

Ein freigegebener Auftrag läuft, das Zeitbudget endet und ein zweiter Actor bittet um eine Erweiterung.

## Abnahmekriterien

- [ ] Für Abwesenheit ohne Auftrag, einen laufenden Auftrag und explizit erweiterte Autonomie sind Ende, Kostenrahmen und Stopp beschrieben.
- [ ] Ein Widerruf und ein veränderter Ausgangsstand führen zu einer prüfbaren Unterbrechung. Der Rückkehrer erkennt ausgeführte und ausstehende Aktionen.
- [ ] Ergebnis mit Gegenbeispiel und verbleibender Frage im Plan festhalten. Eine entschiedene Umsetzung erhält ein eigenes Bauticket.

## Comments

16.12.2026 · Aus der Produktstudio-Discovery übernommen. Die Entscheidung steht noch aus.

16.12.2026 · Die Zustände „Stopp angefordert“ und „Ausgang unklar“ sind im Entwurf getrennt. Offen bleiben Budgetvorgaben und die Regeln für eine Ausführung nach dem Schließen des letzten Fensters. [Software-Design](../specs/agent-runtime.md) · [Vergleich](../research/agent-runtime/vergleich.md) · [Agents](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#agents)

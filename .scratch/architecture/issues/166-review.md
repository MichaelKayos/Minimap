# 166: Persistenzgrenzen und Rückweg prüfen

**What to build:** Die Umstellung an isolierten Altprofilen und mit verzögertem Speicher unabhängig überprüfen.

**Type:** review

**Blocked by:** 165

**Status:** ready-for-human

[Plan und gemeinsame Abnahme](../specs/persistenz.md) · [Zugriffe und Sonderfälle](../specs/persistenz-inventar.md)

## Abnahmekriterien

- [x] Eine Matrix dokumentiert je Bestand den getesteten Adapter, Altformat, Fehlerpfad, Parallelzugriff und Wiederanlauf samt offenen Lücken.
- [ ] Start, Fensterwechsel, Speichern und Beenden sind mit dem Ausgangsstand verglichen. Die Prüfung umfasst die einschlägigen E2E-Journeys.
- [x] Produktiv bleibt JSON aktiv. Für jede offene Abweichung gibt es ein Folgeticket und eine dokumentierte Auswirkung auf eine spätere Freigabe.

## Comments

[Prüfmatrix](../specs/persistenz-pruefung.md) und [Ausgabe der gemeinsamen Prüfungen](165-abschluss.md#comments).

Die unabhängige Prüfung und ein direkter Vergleich aller Abläufe mit dem Ausgangsstand bleiben offen. [Zwischenablage](../../testing/issues/104-zwischenablage-windows.md) und [verzögertes Ende](../../testing/issues/105-e2e-ende-windows.md) sind separat erfasst. Der produktive native Verlauf bleibt in JSON. Eine Freigabe zur produktiven SQLite-Migration ist damit nicht verbunden.

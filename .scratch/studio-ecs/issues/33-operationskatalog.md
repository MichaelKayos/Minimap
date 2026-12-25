# 33: Gemeinsamer Operationskatalog für ECS

**What to build:** Den Katalog nach PR #280 um registrierte Typen, Modellabfrage, Revisionsänderung und isolierte Simulation ergänzen. Fachmodule melden spätere Operationen wie Einträge in 38 und Pakete in 43 am selben Vertrag an.

**Type:** task

**Plan:** [Entscheidungen D6, D12](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 02, 04, 08, agenten-zugriff/07, agenten-zugriff/14

**Status:** ready-for-agent

## Umsetzungsschnitt

Die Definitionen in den Katalog aus #280 eintragen. Zu jeder Operation Eingabe, Ausgabe, feste Fehlergründe, Fähigkeit, Fensterbedarf und Auswirkungen deklarieren. Keine eigene Tür, kein zweiter MCP-Server. Umfang sind ecs.list, ecs.inspect, ecs.edit und ecs.simulate. 34 und 35 liefern die Adapter. Für Änderungen lokale Freigabe und erwartete Revision voraussetzen, ohne eine Freigabe zu erzeugen.

## Abnahmekriterien

- [ ] Jede Operation hat versionierte Schemas für Ein- und Ausgabe, feste Fehlergründe, Seiteneffekte, Rechte und Verhalten ohne Fenster. Ein fehlender Handler fällt beim Bau auf.
  - Prüfung: critical · Das Fehlen eines Handlers lässt die Vollständigkeitsprüfung scheitern · manual
- [ ] Eine Anfrage ohne Berechtigung gibt keine privaten Metadaten preis. Doppelte Aufträge und veraltete Revisionen erzeugen keine zweite Wirkung.
  - Prüfung: critical · Beide Wiederholungen zusammen ergeben eine Wirkung · manual
- [ ] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Generierte Vollständigkeitsprüfung und Vertragstests mit unbekannter Operation und fehlendem Fenster · manual

## Comments

#317 · [Gemeinsamer Katalog und Übergang zu #280](../../../docs/howto/ecs-cli-mcp.md) auf 9b8fd71d7. Die öffentliche Markierungsregel und mitgelieferte Kopien haben sechs Operationen mit demselben Handler je Verb. Direkter Aufruf, CLI und Studio-MCP sind auf Ergebnisgleichheit geprüft. Windows-Prozessprobe mit dem gebauten Programm für list, inspect, edit, simulate, explain und replay bestanden. `edit` liefert eine neue Kopie. Weder Projektzugriff noch Schreiben, Aktivierung oder Abos werden damit freigegeben. Die Integration in die Agenten-API aus #280, deren Autorisierung und die vollständige Parität aller Zugänge bleiben separat.

[Linux 2/3 auf 9b8fd71d7](https://github.com/MichaelKayos/Minimap/actions/runs/51118203311/job/157858813861) · tool-gateway.test.ts erwartete 15 statt 21 Werkzeuge. Die Vertragsprobe enthält jetzt die sechs neuen Namen.

21.12.2026 · Übergabe an den Autopilot. Katalog und Zugriffsprüfung aus #280 abwarten.

25.12.2026 · Vier Operationen im Katalog der Agenten-API, gebaut auf dem Stand ohne PR #351. [Verträge, Prüfweg und Grenzen](../../../docs/howto/ecs-cli-mcp.md#im-katalog-der-agenten-api). Abweichungen: `ecs.edit` schreibt im Katalog das Produktmodell und verlangt „Steuern“; das öffentliche `minimap ecs edit` gibt weiter nur eine Kopie zurück, bis 35 die CLI umstellt. `AGENT_API_VERSION` ist noch nicht erhöht, das geschieht beim Zusammenführen. Nachtrag vom 25.12.2026: Commit 1c96c3755 hat sie erhöht (damals 1.2), seit dem Zusammenführen mit #351 (84c76d0be) steht sie auf 1.6.

# 62: Entscheidungen über denselben Katalog erklären

**What to build:** Veröffentliche eine lesende Operation für Definition, Probe und Erklärung über den Operationskatalog. Keine separate Regellogik für CLI, MCP oder Plugins.

**Type:** task

**Plan:** [Zielarchitektur](../../../docs/adr/0041-deklarative-entscheidungen.md) · [Umsetzungsfolge](../specs/autopilot.md#deklarative-systeme) · [Untersuchung](../research/deklarative-systeme.md)

**Blocked by:** 33, 34, 35, 51, 60

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Alle vier Zugänge liefern für dasselbe Beispiel dieselbe Regel-ID und Spur.
  - Prüfung: critical · Studio, Host, CLI und MCP liefern dieselbe fachliche Antwort · manual
- [ ] Unzulässiges Projekt, fehlende Leserechte und unbekannte Fassung liefern dieselben geschlossenen Ablehnungsgründe.
  - Prüfung: critical · Fremdes Projekt und fehlendes Leserecht geben keine Daten preis · manual
- [ ] Die Erklärung bleibt frei von Schreibrechten. Ein erneuter Aufruf startet keine Ausführung.
  - Prüfung: review · Die Probe löst weder Aktivierung noch Folgeauftrag aus · manual

## Comments

#317 · [Gemeinsamer Katalog und Übergang zu #280](../../../docs/howto/ecs-cli-mcp.md) auf 9b8fd71d7. Die öffentliche Markierungsregel und mitgelieferte Kopien haben sechs Operationen mit demselben Handler je Verb. Direkter Aufruf, CLI und Studio-MCP sind auf Ergebnisgleichheit geprüft. Windows-Prozessprobe mit dem gebauten Programm für list, inspect, edit, simulate, explain und replay bestanden. `edit` liefert eine neue Kopie. Weder Projektzugriff noch Schreiben, Aktivierung oder Abos werden damit freigegeben. Die Integration in die Agenten-API aus #280, deren Autorisierung und die vollständige Parität aller Zugänge bleiben separat.

[Linux 2/3 auf 9b8fd71d7](https://github.com/MichaelKayos/Minimap/actions/runs/51118203311/job/157858813861) · tool-gateway.test.ts erwartete 15 statt 21 Werkzeuge. Die Vertragsprobe enthält jetzt die sechs neuen Namen.

22.12.2026 · Die Vorgänger im Plan müssen vor der automatischen Abholung abgenommen sein.

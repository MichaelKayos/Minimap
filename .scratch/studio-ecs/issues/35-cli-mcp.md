# 35: CLI und MCP aus dem Katalog ableiten

**What to build:** Die Agenten-API aus PR #280 erzeugt alle ECS-Befehle und MCP-Werkzeuge aus dem Katalog. Diagnose und Modellabfragen funktionieren ohne sichtbares Fenster.

**Type:** task

**Plan:** [Entscheidungen D6, D12](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 33, agenten-zugriff/15, agenten-zugriff/16

**Status:** ready-for-agent

## Umsetzungsschnitt

CLI und MCP über das bestehende Register aus #280 ableiten. Nur die zum Aufruf gehörende Identität verwenden. Tests mit synthetischen Tokens, ohne Änderungen an der Benutzerkonfiguration. Native Provider-Einrichtung ist kein Teil dieser Aufgabe.

## Abnahmekriterien

- [ ] ecs.inspect, minimap ecs inspect und ecs_inspect liefern für denselben Aufrufer dieselbe fachliche Antwort. Alle registrierten Operationen werden auch auf Parität geprüft.
  - Prüfung: critical · Alle vier Zugänge liefern denselben fachlichen Wert · manual
- [ ] Ein widerrufenes Token beendet Abos. Rechte für Navigation erlauben keine Änderung. Bei ausstehender Freigabe wartet der Prozess nicht auf ein Fenster.
  - Prüfung: critical · Widerruf beendet das laufende Abonnement · manual
- [ ] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Zwei Clients mit unterschiedlichen Rechten, Widerruf zwischen Abfrage und Aktion sowie Fehlerausgabe im JSON-Modus · manual

## Comments

#317 · [Gemeinsamer Katalog und Übergang zu #280](../../../docs/howto/ecs-cli-mcp.md) auf 9b8fd71d7. Die öffentliche Markierungsregel und mitgelieferte Kopien haben sechs Operationen mit demselben Handler je Verb. Direkter Aufruf, CLI und Studio-MCP sind auf Ergebnisgleichheit geprüft. Windows-Prozessprobe mit dem gebauten Programm für list, inspect, edit, simulate, explain und replay bestanden. `edit` liefert eine neue Kopie. Weder Projektzugriff noch Schreiben, Aktivierung oder Abos werden damit freigegeben. Die Integration in die Agenten-API aus #280, deren Autorisierung und die vollständige Parität aller Zugänge bleiben separat.

[Linux 2/3 auf 9b8fd71d7](https://github.com/MichaelKayos/Minimap/actions/runs/51118203311/job/157858813861) · tool-gateway.test.ts erwartete 15 statt 21 Werkzeuge. Die Vertragsprobe enthält jetzt die sechs neuen Namen.

21.12.2026 · Übergabe an den Autopilot. CLI und Aufrufer aus #280 abwarten.

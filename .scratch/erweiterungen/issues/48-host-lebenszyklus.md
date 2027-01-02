# 48: Aktivierung, Filter und Pflichtprüfungen im Host verbinden

**What to build:** Die Host-Laufzeit führt die korrigierten Ereignis- und Aktivierungspfade über einen Lebenszyklus zusammen.

**Type:** task

**Plan:** [Umsetzungsplan · C](../../architecture/specs/plugin-app-core.md#c-gemeinsamer-stand) · [Review · Integration](../../architecture/research/plugin-app-core/README.md)

**Blocked by:** 47

**Status:** needs-triage

## Umfang

Gemeinsamer Integrationsstand aus #288 und #289. In src/extension-host/run.ts, activation.ts, events.ts sowie den Gegenstellen unter src/main/ipc/plugins die Registrierung vom laufenden Prozess unterscheiden. Die vereinbarte Herkunft und die Filteroptionen von on bis zur Zustellung beibehalten.

## Abnahmekriterien

- [x] Zwei gleichzeitige Aufrufe und ein Startsignal aktivieren eine Instanz genau einmal. Eine Abhängigkeit ist vor Nutzung aktiv.
  - Prüfung: review · Gefilterte A- und B-Meldungen während des Starts erreichen nur aktive Empfänger in der richtigen Reihenfolge. · manual
  - Beleg: test · activation.test.ts prüft einmaligen Start und die Abhängigkeit vor dem Verbraucher. Die Proben B1 und B2 prüfen die Abmeldung und Reihenfolge. · f14ae56d1
- [x] Ein verpflichtender Eingriff vor dem ersten Aufruf aktiviert den zuständigen Handler oder hält die Ausführung an.
  - Prüfung: review · Der Test beginnt vor dem ersten Start und wiederholt ihn während eines Hostwechsels. Kein unkontrollierter Lauf beginnt. · manual
  - Beleg: test · extension-host-intercept.test.ts und A3 prüfen die Pflicht beim Neustart und verwerfen Antworten des alten Hosts. · f14ae56d1
- [ ] Abschalten und Startfehler beenden Beiträge, Abos und Timer. Alte Antworten werden von der neuen Generation getrennt.
  - Prüfung: review · Nach zehn Wechseln entspricht die Zahl aktiver Registrierungen dem Anfangsstand. M1, A1–A3 und B1–B2 bestehen. · manual

## Comments

22.12.2026 · [CI f14ae56d1](https://github.com/MichaelKayos/Minimap/actions/runs/50976425826) bestanden. Lokaler Gesamtcheck mit einem Timeout in EnvironmentView.drawer.test.ts:94 (`Test timed out in 5000ms`). Im Nachlauf 16 von 16 bestanden, betroffener Fall 1438 ms. Änderungsaudit mit zusammengeführter Abdeckung bestanden. [Frühere Fehler und Korrekturen](../../studio-ecs/research/integration-292.md#prüfprotokoll).

22.12.2026 · Aktivierung und Pflichtprüfung verwenden denselben Host. Die Registrierung bleibt beim Wechsel erhalten. extension-host-intercept.test.ts prüft die Herkunft einer Antwort und den Entzug während der Ausführung. [Integrationsstand und Prüfprotokoll](../../studio-ecs/research/integration-292.md#prüfprotokoll).

21.12.2026 · Vor der Triage den Zielstand prüfen. Ist die Korrektur dort bereits enthalten, mit dem angegebenen Gegenfall belegen und keine zweite Implementation anlegen.

01.01.2027 · Folgearbeit zu PR 30, [PluginService A1 und A2](../../architecture/specs/plugin-service.md). Der Schalter meldet verfügbare Hauptteile. Die Aufsicht übernimmt die Abhängigkeiten aus dem Dienst. Der Host meldet den erfolgreichen Start über `extension-host.activated`. Gegenproben in `switch.test.ts`, `plugin-service.test.ts`, `extension-host-parts.test.ts`, `extension-host.test.ts`, `run.test.ts` und `client.test.ts`. Die Prüfstufe von 47 und die Abnahme von M1, A1–A3 und B1–B2 bleiben bestehen.

01.01.2027 · Lokal auf Basis `8e099c6d12` bestanden. Zehn Wechsel mit Ablehnung alter Antworten und ohne verbliebene Timer, Abbruch beim hängenden Start, verspätete Anmeldung und Versagen einer Kernabhängigkeit sind in den genannten Tests abgedeckt. Die 14 Prüfungen in `pruefen.cjs` einschließlich M1, A1–A3 und B1–B2 bestehen mit den aktuellen Aufrufen von `isOff` und `resumeWaits`. Erwartete Ergebnisse unverändert. CI und Review ausstehend.

[PR 33](https://github.com/Luis85/Minimap-Fork/pull/33) bündelt die Umsetzung auf PR 30. [Abnahme und Zuständigkeiten](../../architecture/specs/plugin-service.md) nach E414 bis E417. Die Ticketabnahme bleibt separat.

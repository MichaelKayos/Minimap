---
stage: verify
---

# 15: Kern-Plugins nur benötigte Ports übergeben

**What to build:** Die App übergibt jedem Kern-Plugin zur Laufzeit genau seine vereinbarten Operationen und Ressourcen.

**Type:** task

**Plan:** [Umsetzungsplan · C](../../architecture/specs/plugin-app-core.md#c-gemeinsamer-stand) · [Review · M2](../../architecture/research/plugin-app-core/README.md)

**Blocked by:** erweiterungen/48

**Status:** needs-triage

## Umfang

Gemeinsamer Integrationsstand aus #288 und #289. In src/main/ipc/routes/all.ts und src/main/ipc/plugins/define.ts das gemeinsame Teile-Objekt durch explizite Projektionen ersetzen. Auch idle, Start bei Bedarf und Fehlerpfade einbeziehen. Vorhandene interne Zugriffe aus der Erlaubnisliste berücksichtigen. erweiterungen/38 entscheidet separat über die öffentliche API.

## Abnahmekriterien

- [x] Zwei Test-Plugins mit verschiedenen Ports erhalten nur ihre eigenen Schlüssel. Ein schmaler TypeScript-Typ allein genügt nicht.
  - Prüfung: review · Der M2-Fall sieht nach der Umstellung nur needed. Ein nicht deklarierter Fremdport fehlt auch unter verschachtelten Eigenschaften. · manual
  - Beleg: test · core-fields.test.ts und system-monitor.test.ts prüfen die sichtbaren Schlüssel zweier Teile, auch im Bündel ports. M2 sieht nur needed. · f14ae56d1
- [x] Eine neue Erweiterung mit vorhandener Fähigkeit braucht keine Änderung an compose.ts und routes/all.ts.
  - Prüfung: review · Ein Testmodul lässt sich über den vorgesehenen Einstieg verdrahten und vollständig entfernen. · manual
  - Beleg: test · probe.test.ts bindet einen Testdienst über den Starter ein. Die acht separaten Entfernungsprüfungen übersetzen die jeweils verbleibende App. · f14ae56d1
- [x] Startfehler, Abschalten und Austausch hinterlassen keine globalen Referenzen. Der öffentliche Vertrag bleibt frei von App-Interna.
  - Prüfung: review · M1 gibt Ressourcen einmal frei. Test und Typenpaket zeigen keine zusätzliche öffentliche Berechtigung. · manual
  - Beleg: test · switch.test.ts prüft genau eine Freigabe nach Startfehler. Rollenwechsel und Typengrenze sind durch system-monitor.test.ts und typenpaket.test.ts belegt. · f14ae56d1

## Comments

22.12.2026 · [CI f14ae56d1](https://github.com/MichaelKayos/Minimap/actions/runs/50976425826) bestanden. Lokaler Gesamtcheck mit einem Timeout in EnvironmentView.drawer.test.ts:94 (`Test timed out in 5000ms`). Im Nachlauf 16 von 16 bestanden, betroffener Fall 1438 ms. Änderungsaudit mit zusammengeführter Abdeckung bestanden. [Frühere Fehler und Korrekturen](../../studio-ecs/research/integration-292.md#prüfprotokoll).

22.12.2026 · Alle neun Haupt-Teile benennen ihre internen Dienste in fields. Dieselbe Auswahl gilt vor und nach Aktivierung. core-fields.test.ts und system-monitor.test.ts prüfen auch verschachtelte Dienste und fehlenden Fremdzugriff. [Integrationsstand und Prüfprotokoll](../../studio-ecs/research/integration-292.md#prüfprotokoll).

21.12.2026 · Vor der Triage den Zielstand prüfen. Ist die Korrektur dort bereits enthalten, mit dem angegebenen Gegenfall belegen und keine zweite Implementation anlegen.

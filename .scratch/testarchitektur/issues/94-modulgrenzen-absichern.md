---
stage: verify
---

# 94: Modulgrenzen durch Architekturtests absichern

**What to build:** Die Regeln für Imports, Plugin-Kontext und öffentliche Typen als dauerhafte Prüfungen in die vorhandene Werkzeugkette übernehmen.

**Type:** task

**Plan:** [Umsetzungsplan · C](../../architecture/specs/plugin-app-core.md#c-gemeinsamer-stand) · [Review · M1–M3](../../architecture/research/plugin-app-core/README.md)

**Blocked by:** prozesse-und-zusammenbau/15, erweiterungen/49

**Status:** needs-triage

## Umfang

Gemeinsamer Integrationsstand aus #288 und #289. An tests/lint/zone-der-erweiterungen.test.ts, richtungen.test.ts und die Prüfungen aus #289 anschließen. Die Standvergleiche unter research dienen nur zur Herleitung. Die CI muss ohne fremde Branches und ohne die alten Commit-IDs auskommen.

## Abnahmekriterien

- [x] Negativfälle für direkte, umbenannte und erneut exportierte Fremdimporte schlagen fehl. Die vorgesehene Liste und der Port bleiben erlaubt.
  - Prüfung: review · Die vier Sonderwege aus M3 sind ausgeschlossen. Ein legitimer Import über den veröffentlichten Einstieg besteht. · manual
  - Beleg: test · ein-weg-zu-git.test.ts prüft direkte, umbenannte und erneut exportierte Importe sowie den legitimen Git-Einstieg. Beide Zonenprüfungen bestehen. · f14ae56d1
- [x] Ein Vertragstest prüft die reale Form des Kernkontexts sowie die Bereinigung bei Startfehlern.
  - Prüfung: review · Ein absichtlich zusätzlich übergebener Port lässt den Test scheitern, das korrekte Objekt besteht. · manual
  - Beleg: test · system-monitor.test.ts startet zwei Teile mit demselben Dienstebündel und prüft das Fehlen des fremden Ports. switch.test.ts prüft die Freigabe beim Startfehler. · f14ae56d1
- [x] Die Architekturübersicht und das Rezept für ein neues Kern-Plugin nennen Zuständigkeit, erlaubten Weg und zugehörigen Test.
  - Prüfung: review · Die Beispielerweiterung braucht keine neue Ausnahme und keinen globalen App-Zugriff. · manual
  - Beleg: test · docs/architecture.md und docs/howto/neue-kern-erweiterung.md beschreiben die Zuständigkeit und Auswahl. probe.test.ts zeigt den Weg mit einem eigenen Dienst. · f14ae56d1

## Comments

22.12.2026 · [CI f14ae56d1](https://github.com/MichaelKayos/Minimap/actions/runs/50976425826) bestanden. Lokaler Gesamtcheck mit einem Timeout in EnvironmentView.drawer.test.ts:94 (`Test timed out in 5000ms`). Im Nachlauf 16 von 16 bestanden, betroffener Fall 1438 ms. Änderungsaudit mit zusammengeführter Abdeckung bestanden. [Frühere Fehler und Korrekturen](../../studio-ecs/research/integration-292.md#prüfprotokoll).

22.12.2026 · Die Regeln für Git, der echte Starter und der Test des Typenpakets decken die Grenzen ab. Das Architekturkapitel und das Rezept dokumentieren die interne Auswahl. [Integrationsstand und Prüfprotokoll](../../studio-ecs/research/integration-292.md#prüfprotokoll).

21.12.2026 · Vor der Triage den Zielstand prüfen. Ist die Korrektur dort bereits enthalten, mit dem angegebenen Gegenfall belegen und keine zweite Implementation anlegen.

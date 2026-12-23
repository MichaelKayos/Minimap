---
stage: verify
---

# 47: Beschreiber, Verträge und Schalter zusammenführen

**What to build:** Ein gemeinsamer Beschreiber verbindet deklarierte Ereignisse, Fähigkeiten, Abhängigkeiten, Schalter und Eingriffe.

**Type:** task

**Plan:** [Umsetzungsplan · C](../../architecture/specs/plugin-app-core.md#c-gemeinsamer-stand) · [Review · Integration](../../architecture/research/plugin-app-core/README.md)

**Blocked by:** prozesse-und-zusammenbau/14, 25, 37

**Status:** needs-triage

## Umfang

Gemeinsamer Integrationsstand aus #288 und #289. Auf dem vereinbarten Integrationsstand die Daten aus src/shared/plugins, die Manifestprüfung, die IPC-Verträge und die öffentlichen Typen zusammenführen. Adapter für bisherige Aufrufer im selben Schritt erhalten. Die weitere Ausführung bleibt bei 48 und 49.

## Abnahmekriterien

- [x] Das Register prüft die Vollständigkeit der Haupt- und Renderer-Teile nach ID. Unbekannte oder doppelte Anbieter ergeben feste Fehler.
  - Prüfung: review · Ein fehlender Teil scheitert beim Typcheck und eine doppelte Kennung beim Einlesen. · manual
  - Beleg: test · parts-by-id.test.ts, define.test.ts und register.test.ts prüfen den Listenvertrag. Die Entfernungsprüfung übersetzt den Rest ohne den jeweils gewählten Teil. · f14ae56d1
- [x] Eine feste Erweiterung hat keinen Nutzerschalter. Für umschaltbare Erweiterungen gilt die Vorgabe bis zu einer ausdrücklichen Wahl.
  - Prüfung: review · Git bleibt fest, eine optionale Erweiterung lässt sich abschalten. Widersprüchliche Beschreiber werden abgelehnt. · manual
  - Beleg: test · order.test.ts und switch.test.ts prüfen feste und optionale Erweiterungen sowie Wiederanmeldung und Aufräumen. · f14ae56d1
- [x] Für Ereignisse, Fähigkeiten und Eingriffe stimmen Laufzeitschemas, generierte Typen und Dokumentation überein.
  - Prüfung: review · Aus demselben Beschreiber werden beide Seiten erfolgreich geprüft. Kein internes App-Objekt erscheint im öffentlichen Typenpaket. · manual
  - Beleg: test · typenpaket.test.ts prüft alle fünf Fälle einschließlich aktueller Deklarationen und Erlaubnisliste. Die Nutzerschnittstelle erhält keine internen Kernfelder. · f14ae56d1

## Comments

22.12.2026 · [CI f14ae56d1](https://github.com/MichaelKayos/Minimap/actions/runs/50976425826) bestanden. Lokaler Gesamtcheck mit einem Timeout in EnvironmentView.drawer.test.ts:94 (`Test timed out in 5000ms`). Im Nachlauf 16 von 16 bestanden, betroffener Fall 1438 ms. Änderungsaudit mit zusammengeführter Abdeckung bestanden. [Frühere Fehler und Korrekturen](../../studio-ecs/research/integration-292.md#prüfprotokoll).

22.12.2026 · Das gemeinsame Register verwendet die Beschreiber aus main. Der Test des Typenpakets prüft die unveränderte API-v1-Grenze. Die persönliche Zuordnung aus Prozesse 14 bleibt offen. [Integrationsstand und Prüfprotokoll](../../studio-ecs/research/integration-292.md#prüfprotokoll).

21.12.2026 · Vor der Triage den Zielstand prüfen. Ist die Korrektur dort bereits enthalten, mit dem angegebenen Gegenfall belegen und keine zweite Implementation anlegen.

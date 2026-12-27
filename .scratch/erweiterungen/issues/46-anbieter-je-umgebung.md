---
stage: verify
---

# 46: Anbieter nach Zielumgebung auswählen

**What to build:** Die globale Reihenfolge der Erweiterungen beeinflusst, welcher Anbieter in einem anderen Ordner gewählt wird.

**Type:** bug

**Plan:** [Umsetzungsplan · B](../../architecture/specs/plugin-app-core.md#b-aktivierung-und-anbieter) · [Review · B3](../../architecture/research/plugin-app-core/README.md)

**Blocked by:** 35

**Status:** needs-triage

## Was passiert

Die globale Reihenfolge der Erweiterungen beeinflusst, welcher Anbieter in einem anderen Ordner gewählt wird.

## Erwartet

Bei A mit z und B mit a,z wird in B unabhängig von der Öffnungsreihenfolge a.B gewählt.

## Umfang

PR #289, zuletzt c7474ec88. An src/main/ipc/plugins/host-capabilities.ts, user-extensions.ts und src/main/app/extension-host-parts.ts die Auswahl nach zulässigen Instanzen vor der Deduplizierung durchführen. Dieselbe Regel für die Anzeige im Fenster und den Aufruf im Hauptprozess verwenden. Vertrag der Fähigkeit message-delivery beibehalten.

## Abnahmekriterien

- [x] Bei A mit z und B mit a,z wird in B unabhängig von der Öffnungsreihenfolge a.B gewählt.
  - Prüfung: review · Fenster und Host nennen denselben Gewinner. Das Schließen von A ändert den Gewinner in B nicht. · manual
  - Beleg: test · host-capabilities.test.ts prüft beide Reihenfolgen mit z.A und a.B, z.B sowie das Schließen von A. B3 wählt a.B. · f14ae56d1
- [x] Profilvorrang, gesperrte, fehlende und nicht vertrauenswürdige Instanzen werden pro Umgebung korrekt behandelt.
  - Prüfung: review · Ohne Zielumgebung kann keine Ordnerinstanz gewählt werden. Widerruf wirkt vor dem nächsten Aufruf. · manual
  - Beleg: test · user-extensions-shown.test.ts und host-capabilities.test.ts prüfen Profildaten, Vertrauen, fehlende Zuordnung, Abschaltung und erneute Auswahl nach Entzug. · f14ae56d1
- [x] Ist eine Zustellung bereits möglich gewesen, wird kein zweiter Anbieter automatisch beauftragt.
  - Prüfung: review · Nach einem Timeout nach Versand bleibt das Ergebnis uncertain und der Ersatzzusteller hat null Aufrufe. · manual
  - Beleg: test · Zwei verfügbare Zusteller und ein Timeout nach Versand ergeben uncertain. Die Verbindung zählt genau einen Aufruf an den ersten Anbieter. · f14ae56d1

## Comments

22.12.2026 · [CI f14ae56d1](https://github.com/MichaelKayos/Minimap/actions/runs/50976425826) bestanden. Lokaler Gesamtcheck mit einem Timeout in EnvironmentView.drawer.test.ts:94 (`Test timed out in 5000ms`). Im Nachlauf 16 von 16 bestanden, betroffener Fall 1438 ms. Änderungsaudit mit zusammengeführter Abdeckung bestanden. [Frühere Fehler und Korrekturen](../../studio-ecs/research/integration-292.md#prüfprotokoll).

22.12.2026 · Der Host verwendet für die Wahl dieselbe Liste wie das Zielfenster. host-capabilities.test.ts prüft beide Reihenfolgen, Schließen der anderen Umgebung, Widerruf sowie einen unklaren Versand mit einem verfügbaren Ersatzanbieter. [Integrationsstand und Prüfprotokoll](../../studio-ecs/research/integration-292.md#prüfprotokoll).

21.12.2026 · Vor der Triage den Zielstand prüfen. Ist die Korrektur dort bereits enthalten, mit dem angegebenen Gegenfall belegen und keine zweite Implementation anlegen.

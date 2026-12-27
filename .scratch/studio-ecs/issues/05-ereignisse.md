---
stage: verify
---

# 05: Ereignisse mit dem Kern verbinden

**What to build:** ECS-Systeme abonnieren typisierte Tatsachen des Katalogs aus PR #288. Der Adapter trennt Zustand, Strom und Befehl und markiert Simulation und Wiedergabe.

**Type:** task

**Plan:** [Entscheidungen D6, D11, D12](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md) · [App, Kern und Plugins](../../architecture/specs/plugin-app-core.md)

**Blocked by:** 03, testarchitektur/95, erweiterungen/51

**Status:** needs-info

## Umsetzungsschnitt

Die Ereignisse aus src/shared/contract/events und die Anmeldung aus #288 nutzen. Nur Tatsachen abonnieren. Test mit Lücke, doppelter Zustellung und einem Leser ohne Eingriffsrecht. Keine Einführung eines Ersatzkatalogs.

Die produktive Anbindung verwendet den integrierten Katalog und den bestätigten Lesepfad. Projektfremde und alte Ereignisse ohne eindeutig zuordenbare Herkunft dürfen keine Ausführung auslösen. Vor einer erneuten Freigabe den Integrationsnachweis und die Rechteentscheidung prüfen.

## Abnahmekriterien

- [x] Ein zweimal geliefertes ticket.created löst genau einen Folgeauftrag aus. Nach einer Lücke wird der Quellstand neu gelesen.
  - Prüfung: critical · Zwei Zustellungen ergeben genau einen Auftrag · manual
  - Beleg: test · event-triggers.test.ts prüft Initialisierung, Doppelzustellung, überlappende Seiten, fehlende Herkunft, Fremdprojekt und Neulesung bei Lücke. · 279cb9b01
- [x] Eine reine Anzeige kann weder in den Workflow eingreifen noch einen echten Lauf aus einer Simulation starten. Bei fehlender Trennung bleibt der fremde Eingriff aus.
  - Prüfung: critical · Eine Simulation erreicht keinen echten Ausführungsadapter · manual
  - Beleg: test · event-view.test.ts schließt die Registrierung einer Antwort aus. ecs-events.test.ts übergibt nur eine Aufforderung zum Neulesen, auch bei Wiedergabe. · f14ae56d1
- [x] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Vertragstest für Wiederholung, Initialisierung, fehlende Berechtigung und verspätete Meldung · manual
  - Beleg: test · ecs-events.test.ts und event-view.test.ts prüfen verspätete Meldungen, Abmeldung und Entzug. Der gemeinsame Stand und die Grenzen stehen im Prüfprotokoll. · 279cb9b01

## Comments

22.12.2026 · [CI auf 279cb9b01 bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/51055269095). `npm run check` unter Windows bestanden (28.355 bestanden, 60 übersprungen), `npm run quality:change -- --base origin/main` ohne neuen Befund. Erste Electron-Stufe unter Windows vor der letzten Aufteilung 220/220, danach Linux-Electron grün. Keine echten Provider oder Teamdienste. [Prüfwege, Grenzen und Fehlerausgaben](../research/ereignisse-317.md).

Vorlauf · [Schnellprüfung](https://github.com/MichaelKayos/Minimap/actions/runs/51050375073) `test-main → plugin-host-main`, [Unit-Tests 1–3 und lokaler Schnelllauf](https://github.com/MichaelKayos/Minimap/actions/runs/51051045713) `Cannot read properties of undefined (reading 'checksReady')`, [Coverage und fallow](https://github.com/MichaelKayos/Minimap/actions/runs/51052834566) `2 Funktionen über einer Schwelle`. Erster lokaler Gesamtcheck und Audit während des Umbaus mit vier Befunden. Erster CI-Versuch auf 279cb9b01 mit Fehler in token-blocks.test.ts:243 (`#00aa55` statt `#2e86de`). Nachläufe bestanden.

22.12.2026 · [CI f14ae56d1](https://github.com/MichaelKayos/Minimap/actions/runs/50976425826) bestanden. Lokaler Gesamtcheck mit einem Timeout in EnvironmentView.drawer.test.ts:94 (`Test timed out in 5000ms`). Im Nachlauf 16 von 16 bestanden, betroffener Fall 1438 ms. Änderungsaudit mit zusammengeführter Abdeckung bestanden. [Frühere Fehler und Korrekturen](../../studio-ecs/research/integration-292.md#prüfprotokoll).

22.12.2026 · Die Projektkarte liest ticket.created über die gefilterte Sicht des Katalogs. Gleiche und verspätete Meldungen aktualisieren den Stand nicht doppelt. Der Adapter fordert bei abgelaufenem Cursor eine Neulesung an. Der Weg zu echten Folgeaufträgen bleibt bis erweiterungen/51 und testarchitektur/95 gesperrt. [Prüfweg und Grenzen](../research/integration-292.md).

21.12.2026 · Die Ticketnummern sind nach #300 eindeutig. Katalog und Eingriffe liegen im Zielzweig. [ADR 0040](../../../docs/adr/0040-gefilterte-ereignissicht.md) legt die gefilterte Lesesicht fest. Vor der Verbindung mit produktiven ECS-Systemen fehlen weiterhin erweiterungen/51 und der gemeinsame Vertragstest testarchitektur/95.

21.12.2026 · Zurückgestellt. #288 kollidiert bei den Nummern. Katalog 123/124 und Trennung der Eingriffe 136 auf dem Zielstand verifizieren.

21.12.2026 · Nachtrag zur Klärung. Die Zuordnung läuft über prozesse-und-zusammenbau/13. Erst nach den beiden neuen Blockern und einem Abgleich am Zielstand neu entscheiden.

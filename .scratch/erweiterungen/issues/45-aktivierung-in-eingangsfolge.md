---
stage: verify
---

# 45: Gepufferte Ereignisse geordnet an aktive Empfänger liefern

**What to build:** Beim verzögerten Start sortiert der Host Ereignisse nach Handler und liefert an abgemeldete Handler nach.

**Type:** bug

**Plan:** [Umsetzungsplan · B](../../architecture/specs/plugin-app-core.md#b-aktivierung-und-anbieter) · [Review · B1, B2](../../architecture/research/plugin-app-core/README.md)

**Blocked by:** 19

**Status:** needs-triage

## Was passiert

Beim verzögerten Start sortiert der Host Ereignisse nach Handler und liefert an abgemeldete Handler nach.

## Erwartet

Die Startfolge A1, B2, A3 wird nach der Aktivierung genau in dieser Reihenfolge ausgeliefert.

## Umfang

PR #289, zuletzt c7474ec88. Im Aktivierungsmodul aus #289 die Folge pro Instanz modellieren. Die Anmeldung und deren Widerruf betreffen Liveweg und Puffer. Testort tests/unit/extension-host/activation.test.ts. Die gemeinsame Übernahme der Filter aus #288 erfolgt in erweiterungen/48.

## Abnahmekriterien

- [x] Die Startfolge A1, B2, A3 wird nach der Aktivierung genau in dieser Reihenfolge ausgeliefert.
  - Prüfung: review · Zwei unterschiedliche Ereignisnamen und verzögertes activate ergeben 1, 2, 3 statt 1, 3, 2. · manual
  - Beleg: test · activation.test.ts prüft verzögerten Start mit zwei Ereignisnamen, einmal mit einem und einmal mit zwei Auslösern. B1 liefert 1, 2, 3. · f14ae56d1
- [x] Vor der Auslieferung abgemeldete Empfänger erhalten keine gepufferten oder späteren Ereignisse.
  - Prüfung: review · Eine von zwei identischen Anmeldungen abmelden. Nur die verbleibende erhält den erwarteten Treffer. · manual
  - Beleg: test · Eine von zwei gleichen Anmeldungen endet während activate. B2 liefert nach Abmeldung keine einzige Meldung. · f14ae56d1
- [x] Aktivierungsfehler und Abschalten geben Puffer und Anmeldungen frei. Die nächste Aktivierung beginnt leer.
  - Prüfung: review · Wiederholtes Aktivieren und Abmelden vergrößert weder die Handlerzahl noch die Zahl der Aufrufe. · manual
  - Beleg: test · activation.test.ts wiederholt den Fehlstart mit derselben Quelle. Die Listenerzahl fällt auf null. Nach dem Schließen bleibt auch ein späteres Ereignis ohne Wirkung. · f14ae56d1

## Comments

22.12.2026 · [CI f14ae56d1](https://github.com/MichaelKayos/Minimap/actions/runs/50976425826) bestanden. Lokaler Gesamtcheck mit einem Timeout in EnvironmentView.drawer.test.ts:94 (`Test timed out in 5000ms`). Im Nachlauf 16 von 16 bestanden, betroffener Fall 1438 ms. Änderungsaudit mit zusammengeführter Abdeckung bestanden. [Frühere Fehler und Korrekturen](../../studio-ecs/research/integration-292.md#prüfprotokoll).

22.12.2026 · Der gemeinsame Host puffert pro Instanz und prüft beim Zustellen, ob die jeweilige Anmeldung noch besteht. activation.test.ts prüft verzögerte Aktivierung, Abmeldung und erneuten Start nach Fehler. [Integrationsstand und Prüfprotokoll](../../studio-ecs/research/integration-292.md#prüfprotokoll).

21.12.2026 · Vor der Triage den Zielstand prüfen. Ist die Korrektur dort bereits enthalten, mit dem angegebenen Gegenfall belegen und keine zweite Implementation anlegen.

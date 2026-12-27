---
stage: verify
---

# 07: Diagnose für Erweiterungen an den Host anschließen

**What to build:** Eine Erweiterung erhält über den eigenen Kontext typisierte Messoperationen. Der Host ergänzt die tatsächliche Identität und prüft das Ziel. Der bestehende ExtensionLogger bleibt kompatibel.

**Type:** task

**Plan:** [Diagnostik, Entscheidungen 1–7](../specs/diagnostik.md) · [Schichten](../../../docs/howto/architektur-einstieg.md)

**Blocked by:** 06, erweiterungen/48, erweiterungen/51, prozesse-und-zusammenbau/15

**Status:** needs-triage

## Abnahmekriterien

- [x] Freier Protokolltext wird nicht ungeprüft an den Monitor übertragen. Nur deklarierte Diagnosen sind in der Messansicht sichtbar.
  - Prüfung: review · Eine fremde Erweiterung darf weder Quellenkennung noch Zielordner übersteuern. · manual
  - Beleg: test · extension-host/run.test.ts und erweiterung-messen.e2e.mjs prüfen Erklärung und Anzeige. extension-diagnostics.test.ts verwirft freie Texte und fremde Ziele. · ea16cc12d
- [x] Für jede Instanz und Generation gelten eigene Budgets und Abmeldungen.
  - Prüfung: critical · Ein Neustart beendet offene Spannen nachvollziehbar. Ein spätes Ergebnis der alten Instanz ändert keine aktuelle Messung. · manual
  - Beleg: test · extension-diagnostics.test.ts prüft 16 gleichzeitige und 60 begonnene Messungen je Zeitfenster, Neustart und eine verspätete Antwort. · ea16cc12d
- [x] Der Hauptprozess verarbeitet bei deaktivierter Erweiterung oder entzogenem Recht keine weiteren Diagnosebeiträge dieser Instanz.
  - Prüfung: review · Zwei Ordner mit gleicher Plugin-ID behalten getrennte Spuren. Das Abmelden eines Ordners löscht keine fremden Abos. · manual
  - Beleg: test · extension-diagnostics.test.ts trennt die gleiche Erweiterung in zwei Ordnern und prüft Abschalten sowie Entzug während der Messung. · ea16cc12d

## Comments

22.12.2026 · [CI ea16cc12d bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/51120439870) mit 28.406 bestandenen und 38 übersprungenen Tests. Lokaler Schnelllauf mit zwei überholten Werkzeuglisten, StudioSidebarCard.test.ts (`expected false to be true`) und Zeitlimit in studio-design-systems.test.ts. Im seriellen Nachlauf einschließlich feste-texte.test.ts bestanden 49 Tests. `npm run check` unter Windows mit Zeitlimits in EnvironmentView.drawer.test.ts (`Test timed out in 5000ms`) und EnvironmentView.narrow.test.ts (`Hook timed out in 10000ms`). Im seriellen Nachlauf bestanden alle 22 Tests. `npm run quality:change -- --base origin/main` ohne neuen Befund in 140 Dateien. Persönliche Abnahme ausstehend.

#317 · Im [Host-Vertrag](../../../docs/howto/erweiterung-messen.md) kann ein Haupt-Teil jetzt die Namen seiner Messungen im Manifest erklären. In der Windows-Electron-Journey `erweiterung-messen.e2e.mjs` meldete die Messprobe über den echten Host „abgleich“ mit erfolgreichem Ergebnis. Getrennte Ordner und Widerruf sind mit Testverbindungen geprüft. Für die isolierte Probe kamen keine fremden Erweiterungen oder Nutzerdaten zum Einsatz.

Vorlauf · Die lokale Typprüfung meldete TS2741 in api-surface.ts, TS2345 in catalog.ts, TS2322 in studio-mcp.ts und TS2344 im Pakettest. Die Deklarationen sind neu erzeugt und die fünf Paketprüfungen bestanden. [Schnellprüfung](https://github.com/MichaelKayos/Minimap/actions/runs/51116916973/job/157851957215) meldete `plugin-host → diagnostics`. Der Host bekommt nur noch einen Schreibzugang. [Linux 2/3](https://github.com/MichaelKayos/Minimap/actions/runs/51118203311/job/157858813861) meldete die fehlende optionale Diagnosefläche in der Katalogprobe und den festen Text `ms`. Die Probe verwendet ein Manifest mit erklärter Messung. Die Anzeige nutzt die gemeinsame Übersetzung der Dauer.

#317 · [Interner Lebenszyklus für Plugin-Aktivitäten](../../../docs/howto/plugin-aktivitaet.md) in 0369001a7 mit Inbox und Canvas. Erfasst werden Anmeldungen im Studio. Eine öffentliche Diagnoseschnittstelle für Nutzer-Erweiterungen, deren Budgets und der Anschluss an Messspuren im Systemmonitor bleiben offen.

21.12.2026 · Folgeauftrag. Kein Netzwerkexport und kein Zugriff auf echte Nutzerdaten für die Prüfung.

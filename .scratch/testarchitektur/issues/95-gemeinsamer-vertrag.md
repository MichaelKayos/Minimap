---
stage: verify
---

# 95: Zusammenspiel von Host, Ereignissen und Workflows absichern

**What to build:** Die drei gemeinsamen Szenarien aus dem Architekturreview als wiederholbare Prüfung am integrierten Stand ausführen.

**Type:** task

**Plan:** [Umsetzungsplan · C](../../architecture/specs/plugin-app-core.md#c-gemeinsamer-stand) · [Review · Integration](../../architecture/research/plugin-app-core/README.md)

**Blocked by:** 94, workflows/61

**Status:** needs-triage

## Umfang

Gemeinsamer Integrationsstand aus #288 und #289. Die vorhandenen Modulprüfungen um den Weg über echte Register und Testadapter erweitern. Für den sichtbaren Ablauf die bestehende Workflow-Journey aus #288 nutzen. Vor Änderungen an E2E die Teststrategie und das Journey-Rezept lesen. Keine echten Provider, Teamdienste oder externen Schreibvorgänge.

## Abnahmekriterien

- [x] Zwei Umgebungen öffnen, Anbieter auswählen, eine schließen und den Zustellstand der anderen prüfen.
  - Prüfung: critical · Keine falsche Zuständigkeit und keine zweite Zustellung nach einem unklaren Ergebnis. · manual
  - Beleg: test · host-capabilities.test.ts prüft das Schließen des fremden Ordners, gewählte Instanz und ungewisse Zustellung ohne zweiten Aufruf. · f14ae56d1
- [x] Bei verzögertem Start und Hostwechsel greift die erste Pflichtprüfung. Journal und Ansicht nennen den Wartegrund.
  - Prüfung: critical · Kein unbestätigter Start und keine Ausführung durch Nachlesen oder Wiedergabe einer Spur. · manual
  - Beleg: test · workflow-permission.test.ts hält den ersten Start zurück und prüft den Verbindungswechsel. RunIntercept.test.ts und die Electron-Journey prüfen Freigabe und Journal. · 279cb9b01
- [x] Beim Nachlesen mit zwei Seiten, parallelem Eingang und Abmeldung gilt dieselbe Reihenfolge wie live. Die Freigabe nennt den gemeinsamen Commit und alle Prüfergebnisse.
  - Prüfung: critical · M1–M3, A1–A7 und B1–B3 haben jeweils einen passenden laufenden Test. Der Zielstand enthält keine offenen Konflikte. · manual
  - Beleg: test · events.test.ts prüft zwei Seiten, parallelen Eingang und Abmeldung. 14 Architekturvergleiche und ein-weg-zu-git.test.ts bestanden. · 279cb9b01

## Comments

22.12.2026 · [CI auf 279cb9b01 bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/51055269095). `npm run check` unter Windows bestanden (28.355 bestanden, 60 übersprungen), `npm run quality:change -- --base origin/main` ohne neuen Befund. Erste Electron-Stufe unter Windows vor der letzten Aufteilung 220/220, danach Linux-Electron grün. Keine echten Provider oder Teamdienste. [Prüfwege, Grenzen und Fehlerausgaben](../../studio-ecs/research/ereignisse-317.md).

Vorlauf · [Schnellprüfung](https://github.com/MichaelKayos/Minimap/actions/runs/51050375073) `test-main → plugin-host-main`, [Unit-Tests 1–3 und lokaler Schnelllauf](https://github.com/MichaelKayos/Minimap/actions/runs/51051045713) `Cannot read properties of undefined (reading 'checksReady')`, [Coverage und fallow](https://github.com/MichaelKayos/Minimap/actions/runs/51052834566) `2 Funktionen über einer Schwelle`. Erster lokaler Gesamtcheck und Audit während des Umbaus mit vier Befunden. Erster CI-Versuch auf 279cb9b01 mit Fehler in token-blocks.test.ts:243 (`#00aa55` statt `#2e86de`). Nachläufe bestanden.

22.12.2026 · [CI f14ae56d1](https://github.com/MichaelKayos/Minimap/actions/runs/50976425826) bestanden. Lokaler Gesamtcheck mit einem Timeout in EnvironmentView.drawer.test.ts:94 (`Test timed out in 5000ms`). Im Nachlauf 16 von 16 bestanden, betroffener Fall 1438 ms. Änderungsaudit mit zusammengeführter Abdeckung bestanden. [Frühere Fehler und Korrekturen](../../studio-ecs/research/integration-292.md#prüfprotokoll).

22.12.2026 · Anbieterwahl und Widerruf werden mit dem Register und einem Host-Ersatz geprüft. Die gemeinsame Abnahme über die Workflow-Ansicht einschließlich Journal und Wartegrund steht aus. [Integrationsstand und Prüfprotokoll](../../studio-ecs/research/integration-292.md#prüfprotokoll).

21.12.2026 · Vor der Triage den Zielstand prüfen. Ist die Korrektur dort bereits enthalten, mit dem angegebenen Gegenfall belegen und keine zweite Implementation anlegen.

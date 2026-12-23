---
stage: verify
---

# 05: Erste Messspur vom Kern bis zur Anzeige

**What to build:** Das eingebaute Monitor-Plugin zeigt pro sichtbarer Messung die Gesamtdauer und die parallelen Schritte zum Lesen von Terminalbäumen und Systemprozessen. Die technische Spur erhält Stufe, Status und zusammengehörige Kennungen.

**Type:** task

**Plan:** [Diagnostik, Entscheidungen 1–7](../specs/diagnostik.md) · [Schichten](../../../docs/howto/architektur-einstieg.md)

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Die Messlogik ist von Abo und Fensterscope getrennt. Der Hauptschritt und beide Teilschritte tragen dieselbe Ablaufkennung und eindeutige Schrittkennungen.
  - Prüfung: review · Eine kontrollierte Uhr belegt parallele Zeiten. Die Gesamtdauer ist die vergangene Zeit und keine Summe. · manual
  - Beleg: test · operation-trace.test.ts – Kontrollierte Uhr, drei Schritte, eine Trace-ID. Parallele Schritte sind in Startreihenfolge sichtbar. · 29135ad7a
- [x] Ein optionaler, schemageprüfter Zusatz zeigt den Durchlauf ohne Nutzdaten. Ältere Stände ohne Zusatz bleiben lesbar.
  - Prüfung: critical · Ein Stand mit fehlender Prozessliste zeigt nicht verfügbar. Freie Zusatzfelder werden vom Diagnoseschema verworfen. · manual
  - Beleg: test · operation-trace.test.ts und SystemMonitorPage.test.ts – Fehlende Systemdaten, verbotene Zusatzfelder und alte Stände ohne Messspur geprüft. · 29135ad7a
- [x] Die Ansicht ist lesend und zweisprachig. Sie erzeugt keine weitere Messschleife und schreibt die Messwerte nicht auf die Platte.
  - Prüfung: review · Bei unsichtbarem Fenster oder nach Abmeldung startet keine weitere Messung. Beim Öffnen sind Dauer und Ergebnis sichtbar. · studio
  - Beleg: test · monitor.performance.test.ts und SystemMonitorPage.test.ts – Unsichtbare Fenster messen nicht. Texte und Anzeige für beide Sprachen geprüft. · 29135ad7a
  - Beleg: screenshot · ![Messspur in der Live-App](assets/05-erste-messspur-1.png) · 29135ad7a

## Comments

21.12.2026 · Lokaler Umsetzungsschnitt für die erste sichtbare Messspur. Keine neue Freigabe für fremde Erweiterungen.

21.12.2026 · 7da1f3712 trennt Messung und Abo. a181c2037 ergänzt Messzeitpunkt und Diagnoseausfall ohne Wiederholung der fachlichen Operation. 58 gezielte Tests bestanden. In der Live-App mit leerem Testordner drei Schritte und eine Ablaufkennung gesehen. Fehlende Prozessliste unter Windows zeigt „nicht verfügbar“. Die Erweiterung auf andere Quellen folgt in 06–10. Die abschließende Prüfung am PR steht noch aus.

21.12.2026 · Lokaler Gesamtcheck auf 9567906cf vor der Windows-Korrektur: 21.203 Tests bestanden, 51 übersprungen, ein Fehler in extension-trust.test.ts:150 (EPERM: operation not permitted, symlink). Im unveränderten b08253b41 reproduziert. Die aus main übernommene Testanpassung 8d97b1267 prüft auf Windows einen Verzeichnisverweis und erhält den Datei-Link-Test für die übrigen Systeme.

21.12.2026 · [CI grün für 8d97b1267](https://github.com/MichaelKayos/Minimap/actions/runs/50792199537) einschließlich Linux-E2E, Coverage und fallow. 203 gezielte Tests, Typprüfung und Qualitätsaudit auf 29135ad7a bestanden. Beide E2E-Fälle zum Abschalten von Erweiterungen bestanden auch bei der Wiederholung. Lokaler Gesamtcheck auf 8d97b1267: „npm test: FEHLGESCHLAGEN (Exit-Code 1)“, „HookTimeoutError: Hook timed out in 10000ms“ bei EnvironmentView.keys.test.ts:30, beforeAll(loadInbox). 2.204 von 2.205 Dateien bestanden, 21.217 Tests grün, 71 übersprungen. Nur das Laden der Inbox lief in das Zeitlimit. Unveränderte Datei einzeln mit einem Worker auf demselben Stand: 19/19 bestanden. Keine Zeitgrenze geändert. Der automatische Aufruf von quality entfiel. Im nachgeholten Lauf meldete fallow health zunächst zwei Befunde in SessionOverviewTable.vue wegen der fehlenden Tests. Der Nachlauf mit Coverage bestand ebenfalls 19/19. Die getrennt zusammengeführten Messwerte ergaben bei quality:health null Befunde. Der ursprüngliche Gesamtcheck bleibt als fehlgeschlagen dokumentiert. Die fachlichen Kriterien sind belegt. Die unabhängige Abnahme bleibt offen.

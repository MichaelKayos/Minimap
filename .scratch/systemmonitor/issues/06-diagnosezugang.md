---
stage: verify
---

# 06: Strukturierte Diagnose an den Besitzer binden

**What to build:** Den Messzugang der ersten Spur für weitere Kernmodule öffnen. Bestehende Logger und Anfragekennungen mit einer begrenzten, ausschließlich lokalen Sicht verbinden.

**Type:** task

**Plan:** [Diagnostik, Entscheidungen 1–7](../specs/diagnostik.md) · [Schichten](../../../docs/howto/architektur-einstieg.md)

**Blocked by:** 05

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Je Quelle gibt es einen zugewiesenen Zugang mit erlaubten Operationen. Unbekannte Felder und freie Nutzdaten werden vor Übergabe an den Monitor abgewiesen.
  - Prüfung: review · Eine Testquelle kann weder fremde Kennungen setzen noch Prompts, Pfade oder Fehlertexte einschleusen. · manual
  - Beleg: test · system-monitor.test.ts und trace-store.test.ts – Das zweite Plugin findet keine Zugangsfabrik. Unzulässige Operationen und freie Inhalte erscheinen nicht im Speicher. · 29135ad7a
- [x] Ein Trace trägt Vorgänger, Start, Ende und Ausgang. Synchrone und asynchrone Fehler sowie Abbrüche beenden den betroffenen Schritt genau einmal.
  - Prüfung: critical · Zwei gleichzeitige Anfragen haben getrennte Spuren. Ein späterer Hintergrundtakt übernimmt keine alte Anfragekennung. · manual
  - Beleg: test · trace-store.test.ts und monitor.performance.test.ts – Fehler, Widerruf, Fensterende und verspätete Ergebnisse schließen jeden Schritt höchstens einmal. Das zweite Fenster misst weiter. · 29135ad7a
- [x] Speicher und Zahl aktiver Quellen sind begrenzt. Überlauf und fehlende Messungen werden explizit ausgewiesen.
  - Prüfung: review · Unter Last wird die älteste Probe verworfen, ohne den Fachaufruf zu blockieren oder denselben Fehler rekursiv zu protokollieren. · manual
  - Beleg: test · trace-store.test.ts – Maximal 16 aktive Zugänge, 32 offene Abläufe je Zugang und 32 Schritte je Ablauf geprüft. Der Speicher hält 256 Proben und zählt verdrängte und ausgelassene Messungen getrennt. · 29135ad7a

## Comments

21.12.2026 · Lokaler Messspeicher in cacfc7210, Abbruch je Fenster in bbfac7d6e und Zuweisung beim Start des Monitors in 9809a849a. Die vier zusätzlichen Fälle zur Abmeldung und der Test mit einem zweiten Plugin schlugen zunächst fehl und bestanden nach der Anpassung. Der allgemeine Verlauf und die Anbindung von Nutzererweiterungen bleiben getrennte Aufgaben. Der Qualitätslauf des ersten Zwischenstands meldete „Unused type exports: Recorder“. Der Typ ist seit 9809a849a intern.

21.12.2026 · Nachprüfung der Lebensdauer. Der Test hält beide Messungen offen und meldet das erste Fenster ab. Die erste Spur muss sofort abgebrochen sein, die zweite weiterlaufen. Späte Ergebnisse dürfen den Abschluss weder ändern noch erneut an das Fenster senden. Die Quelle des Monitors darf nur in seinem eigenen Haupt-Teil geöffnet werden.

21.12.2026 · Manueller Start auf 9567906cf mit der Messspur aus 05. Die Abnahme von 05 bleibt separat. Dieser Schritt betrifft den lokalen Kern. Externe Erweiterungen und Filter in der Oberfläche folgen in 07 und 09.

21.12.2026 · Folgeauftrag. Kein Netzwerkexport und kein Zugriff auf echte Nutzerdaten für die Prüfung.

21.12.2026 · [CI grün für 8d97b1267](https://github.com/MichaelKayos/Minimap/actions/runs/50792199537) einschließlich Linux-E2E, Coverage und fallow. 203 gezielte Tests, Typprüfung und Qualitätsaudit auf 29135ad7a bestanden. Beide E2E-Fälle zum Abschalten von Erweiterungen bestanden auch bei der Wiederholung. Lokaler Gesamtcheck auf 8d97b1267: „npm test: FEHLGESCHLAGEN (Exit-Code 1)“, „HookTimeoutError: Hook timed out in 10000ms“ bei EnvironmentView.keys.test.ts:30, beforeAll(loadInbox). 2.204 von 2.205 Dateien bestanden, 21.217 Tests grün, 71 übersprungen. Nur das Laden der Inbox lief in das Zeitlimit. Unveränderte Datei einzeln mit einem Worker auf demselben Stand: 19/19 bestanden. Keine Zeitgrenze geändert. Der automatische Aufruf von quality entfiel. Im nachgeholten Lauf meldete fallow health zunächst zwei Befunde in SessionOverviewTable.vue wegen der fehlenden Tests. Der Nachlauf mit Coverage bestand ebenfalls 19/19. Die getrennt zusammengeführten Messwerte ergaben bei quality:health null Befunde. Der ursprüngliche Gesamtcheck bleibt als fehlgeschlagen dokumentiert. Die fachlichen Kriterien sind belegt. Die unabhängige Abnahme bleibt offen.

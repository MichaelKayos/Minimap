---
resolved_from: ready-for-agent
---

# 08: Journal und Zusteller mit Ersatz-Runtime

**What to build:** Der Zusteller im Hauptprozess führt Zustellungen dauerhaft im Journal: Zustände, Routing, Grenzen, Pause, Neustart und Wiederholen, zunächst gegen eine deterministische Ersatz-Runtime.

**Type:** task

**Blocked by:** 03, 04

**Status:** resolved

Plan: [spec.md](../spec.md), §5, Q2, Q3, Q12, Q13, Q18, Q19, Q22, MI-05, MI-07, MI-08, MI-09, MI-10.

## Abnahmekriterien

- [x] Journal nach der Entscheidung aus 03, ein Schreiber; Zustände *wartet*, *wartet auf Freigabe*, *in Arbeit*, *erledigt*, *gescheitert*, *unklar*, *angehalten*, *abgebrochen* (Q13) mit erlaubten Übergängen als reine Funktion.
- [x] Doppelte Ereignisse aus Watcher und Abgleich erzeugen keine zweite Zustellung; Neustart übernimmt *wartende* ohne alte Nachrichten neu zu starten (MI-07, Q22).
- [x] Nur adressierte, aktivierbare Agenten werden aktiviert; eine Runde aktiviert jeden höchstens einmal, Antworten lösen keine Folgerunde aus (MI-05, Q18).
- [x] Grenzen der Kette (Aktivierungen, Weitergaben, Dauer, Turns gleichzeitig, Minuten je Turn) mit Startwerten aus §5.4, je Umgebung einstellbar; bei Erreichen *angehalten*, nur eine neue menschliche Nachricht setzt zurück. Wechselnde Agenten, neue Chats und Selbstadressierung umgehen sie nicht (MI-09, Q19).
- [x] Pause verhindert neue Turns; Stoppen betrifft nur den gewählten Turn; ein unbestätigter Stopp erscheint nicht als *erledigt* (MI-10).
- [x] Läuft, solange ein Fenster der Umgebung offen ist; ein beim Beenden abgebrochener Turn wird *unklar* und nie still wiederholt; „Erneut ausführen“ ist ein neuer Versuch derselben Zustellung (Q12, Q22, MI-08).
- [x] Unit-Tests für Zustände, Routing und Grenzen; Integrationstests mit Kill an jeder Persistenzgrenze; Stryker für Routing-, Grenz- und Dedupe-Regeln.

## Comments

- Zusteller und Journal in den Nutzerdaten je Umgebung gebaut. Reservierungen werden vor dem Runtime-Aufruf synchronisiert. Die Fensterlaufzeit bleibt bei einem Renderer-Neuladen erhalten. Bei Journalverlust während des Betriebs bleiben weitere Starts gesperrt; nach Neustart behandelt die Baseline vorhandene Dateien als Historie.
- Tests mit Ersatz-Runtime und echten temporären Journalen prüfen Runde, Dedupe, Wiederanlauf, Freigabe, Kausalitätsgrenze, Pause, einzeln bestätigten Stopp und unterbrochenen Turn. Der Wiederanlauf nach Antwortveröffentlichung und eine abgeschnittene letzte Zeile sind abgedeckt. Die Persistenzgrenzen wurden mit simuliertem Prozessende und gezielt veränderten Dateien geprüft.
- Der erste Test für abgeschnittene Zeilen fand unter Windows eine gesperrte Kürzung über den Append-Deskriptor. Eine getrennte, auf Dateiidentität geprüfte Reparatur öffnet ihn schreibbar. Die IPC-Kanäle verwenden die Punktform des Hauptvertrags.
- Der erste fokussierte Stryker-Lauf brach im Prüflauf ab: Die bisher sofortige Beendigung ohne geöffnete Umgebung wartete fälschlich auf ein leeres Journal-Versprechen. Der Shutdown wartet jetzt nur bei geöffneten Journalen. ESLint fand außerdem eine modulweite Set-Instanz; sie ist jetzt eine Konstantenliste.
- Nach den Korrekturen: `check:fast` (Typprüfung und oxlint), gezieltes ESLint und der gezielte Lauf für App-Zusammenbau und Zustellung (24 Tests) waren grün.
- Stryker wurde auf drei Zeilen zu Routing, Aktivierungsgrenze und Dedupe eingegrenzt. Der inkrementelle Lauf erkannte alle 13 Mutanten. Zehn Ergebnisse stammen aus dem erfolgreichen ersten Lauf, drei aus der gezielt ergänzten Prüfung für Antworten von Menschen und Agenten.
- Die Dateiwächter- und Zustelltests liefen fünfmal gemeinsam grün (jeweils 14 Tests). Der einmalig rote Checkout-Fall blieb im gezielten Lauf zwischen 1,895 und 2,611 Sekunden. Nur sein Gesamtzeitlimit wurde wegen der mehreren aufeinanderfolgenden Wartezyklen mit echtem Dateisystem auf 15 Sekunden gesetzt; alle Zustandsprüfungen und einzelnen Wartezeiten blieben gleich.

- Der integrierte ESLint-Lauf meldete 474 Codezeilen in delivery.test.ts (Grenze 450). Die gemeinsam verwendeten Testdaten wurden ohne Änderung an den Prüfungen ausgelagert.
- Die Integrationsreview fand zwei Fehlläufe: Ein neuer Lesestand mit identischem Profil unterbrach die reservierte Zustellung während des Vorlagenlesens; ein vorübergehend unklarer Checkout konnte nach einer langsamen Anmeldeprüfung wartende Zustellungen abbrechen. Der Vergleich verwendet jetzt die für den Turn wirksamen Profilwerte, und der Zusteller wartet bei unklarem Checkout auch zwischen zwei Zustellungen.
- Die Spezifikationsprüfung fand gleichzeitige Turns verschiedener Profile im selben Chat und alte, weiterhin angehaltene Zustellungen nach einem neuen Auftrag. Der Zusteller lässt jetzt je Profil und je Chat nur einen laufenden Turn zu. Eine neue menschliche Nachricht beginnt die Kette im eigenen Chat neu und bricht dort zuvor an Grenzen angehaltene Zustellungen ab.
- Die Integrationsreview fand, dass das Beenden das Journal bereits nach dem Abbruchsignal schließen konnte. Der Beenden-Schritt wartet jetzt innerhalb seiner bestehenden Frist auf die laufenden Turns. Unter Windows hat der Prozess-Worker so Zeit, den Abbruch auszuführen. Die Zustellung steht schon währenddessen auf unklar, und eine verspätete Antwort wird nicht veröffentlicht.
- Wenn die App nach der Veröffentlichung einer Weitergabe vor dem Vormerken des Empfängers ausfällt, wird die bereits journalgebundene Datei beim Abgleich erkannt. Wiederherstellung der ursprünglichen Zustellung und Vormerkung der neuen Zustellung stehen in derselben Journalzeile. Der übrige Dateibestand bleibt Historie.

- Fake-E2E für Neustart, Grenzen, Gruppenrunde und Stoppen sowie Journal- und Routingtests bestanden. Für drei ausgewählte Regeln wurden 13 Mutanten geprüft. Eine Prozess-Kill-Matrix für jede einzelne Persistenzgrenze steht aus.

- Nachprüfung auf `cd76dd7d`: Die gezielten Inbox-Unit- und Komponententests (62 Tests) bestanden. Fake-E2E 45 (Wiederanlauf nach Hauptprozess-Absturz) bestand im isolierten Wiederholungslauf `run-oTSFo1`. Der erste Lauf `run-0W6dza` endete mit „Kein aktuelles Fenster“ und „Die App läuft nicht“, anschließend überschritt der Worker seine Beenden-Frist. In Fake-E2E 42 bestanden die Assertions für Senden, Wiederholen und Stoppen, der Lauf meldete anschließend „Worker teardown timeout of 45000ms exceeded“ (`run-p6KEsa`). Die Kill-Matrix für jede Persistenzgrenze steht aus. Die Abhängigkeiten 03 und 04 sind offen.

- Nachprüfung: 21 Prozess-Kill-Integrationsfälle mit echtem Dateisystem und Ersatz-Runtime bestanden. Geprüft sind Vormerkung, Turn- und Freigabereservierung, Veröffentlichung von Antworten, Freigabefragen und Weitergaben, der Abschluss im Journal sowie abgeschnittene letzte Journalzeilen. Beim Neustart bleibt Historie ohne neue Zustellung, unklare Turns werden nicht wiederholt und bekannte Weitergaben werden genau einmal zugestellt. Die 13 Stryker-Mutanten sind im bisherigen Lauf belegt. Fake-E2E 42 für Senden, Wiederholen und Stoppen bestand im vollständigen isolierten Lauf `run-3BsMnH`. 04 ist geschlossen. Der offene Spike 03 sperrt das Schließen von 08.

- Nachprüfung auf `427124dc`: Alle 21 Prozess-Kill-Fälle bestanden. Fake-E2E bestätigte Wiederanlauf, Zustellung, Wiederholung, Stopp, Kettenlimit und Branchwechsel (`run-n1VuMQ`). Der letzte offene Blocker 03 ist geschlossen.

- Abschlussreview: Der Turn erhält die frühere Frist aus Turn- und Kettenlimit. Der Zusteller prüft sie vor Reservierung, Start, Neuaufbau und Veröffentlichung. Eine erreichte Kettenfrist bricht den Turn ab. Sein Ausgang bleibt unklar und die Oberfläche zeigt die Kette als angehalten. Regressionstests prüfen Abbruch, ausbleibende Veröffentlichung und den Fristcheck nach dem Schreiben der temporären Datei.

---
resolved_from: ready-for-agent
---

# 06: Chats anlegen, schreiben und archivieren

**What to build:** Nachrichten aus der App schreiben: Dialog „Neuer Chat“, Composer mit Empfängern, Art, „Antwort erwartet“ und Referenzen, Entwurf je Chat, Umbenennen, Archivieren und Löschen archivierter Chats.

**Type:** task

**Blocked by:** 04, 05

**Status:** resolved

Plan: [spec.md](../spec.md), §4, Q4, Q18, Q21, Q32, MI-01, MI-14. Clickdummy: [`prototype/agent-inbox/`](../prototype/agent-inbox/README.md)

## Abnahmekriterien

- [x] „Neuer Chat“ legt genau einen Ordner mit `thread.md` und einer Datei je Nachricht an, atomar veröffentlicht (MI-01).
- [x] Composer: Empfänger als Chips, „+ Empfänger“ mit „Alle Agenten · Runde“, Art, „Antwort erwartet“, rechts die Zahl der Agenten, die aktiviert würden; Senden mit Strg/Cmd+Enter; Entwurf bleibt je Chat.
- [x] Referenzen: eine Auswahl mit Suche und Mehrfachwahl über Epics, Features (mit ihren Tickets darunter) und Tickets; im Dialog „Neuer Chat“ zugeklappt (Q32).
- [x] Nachrichten sind unveränderlich; Umbenennen ändert nur `thread.md`; Archivieren fragt nach offenen Fragen und Zustellungen; Löschen nur archivierter Chats nach Bestätigung (Q21). Archivieren startet nichts (MI-14).
- [x] Beim ersten Chat einer Umgebung bietet die Einrichtung den `.gitignore`-Eintrag für `.minimap/chats/` an; Minimap ändert `.gitignore` nicht ungefragt (Q4).
- [x] Ohne Zusteller (vor 08) bleiben Nachrichten an Agenten sichtbar auf *wartet*.
- [x] Unit-Tests für Writer und Entwürfe; e2e: Chat anlegen, schreiben, archivieren, löschen.

## Comments

- Vier Writer-Tests mit temporären Dateien, ein Entwurfstest mit Ersatz-API und zwei Vertragskanaltests bestanden. Der Fake-E2E-Fall 41 ist für den gemeinsamen Lauf vorgesehen. Die Zustellung wertet die neue Nachrichtenmarke für Runden im folgenden Integrationsschritt aus.

- Der integrierte ESLint-Lauf meldete drei Promise-Rückgaben im Menütyp. Der Typ erlaubt jetzt sowohl synchrone als auch asynchrone Aktionen.

- Fake-Electron-E2E meldete beim Anlegen eines Chats einen Klonfehler in der Electron-Bridge. Die Store-Grenze validiert Schreibbefehle und Entwürfe mit den IPC-Schemas und gibt flache Werte und neu gelesene Arrays und Objekte weiter. Synchrone Bridge-Fehler sind Ergebnisse.

- Fake-E2E für Anlegen, Senden, Archivieren und Löschen bestanden. Der Zwischenstand vor dem Zusteller wurde im integrierten Aufbau nicht separat geprüft.

- Nachprüfung auf `cd76dd7d`: Die gezielten Inbox-Unit- und Komponententests (62 Tests) und Fake-E2E 41 für Anlegen, Senden, Archivieren und Löschen bestanden. In `83483736` ist die Anzeige „wartet“ vor Anbindung der Zustellanzeige im Quelltext belegt. Ein separater Lauf dieses Zwischenstands bleibt offen. Die Abhängigkeiten 04 und 05 stehen noch in Verify.

- Nachprüfung: Der separat gebaute Fake-Electron-Stand `83483736` zeigte bei einer neuen, an einen Agenten adressierten Nachricht mit erwarteter Antwort sichtbar „wartet“ vor Anbindung der Zustellanzeige (`run-MoqcRn`). Der alte Dialog löste den bereits in `fff3078c` behobenen Electron-Klonfehler aus (`run-T33XaJ`). Die Statusprobe schrieb daher einen flachen Befehl über die echte Inbox-Bridge. Die aktuelle Oberfläche bestand den vollständigen Durchlauf zum Anlegen, Senden, Archivieren und Löschen. 04 und 05 sind geschlossen. Abnahme bestanden.

- Abschlussreview: Das Wiederöffnen nimmt vorhandene Nachrichten als Archivhistorie auf. Vorgemerkte Zustellungen werden auch bei Pause verworfen. Ein im Archiv beobachtetes journalgebundenes Weitergabe-Ergebnis bleibt über Neustarts und auch bei späterer Wiedereinlesung als neue Datei von der Zustellung ausgeschlossen. Regressionstests prüfen Altbestand und eine neue Nachricht nach dem Wiederöffnen.

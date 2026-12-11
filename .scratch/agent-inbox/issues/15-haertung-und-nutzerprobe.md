# 15: Härtung, Plattformen und Nutzerprobe

**What to build:** Journeys A–G Ende zu Ende mit Neustart, Branchwechsel und Grenze; Sicherheit, Barrierefreiheit, Last und Windows/macOS geprüft; Nutzerprobe nach §10.

**Type:** task

**Blocked by:** 10, 11, 12, 13, 14

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), §9.1, §9.2, §9.3, §10, MI-09, MI-11.

## Abnahmekriterien

- [x] e2e A–G mit Ersatz-Runtime, einschließlich App-Neustart, Branchwechsel (Baseline) und Grenze.
- [x] Fremde Umgebung, Symlink, unsichere Referenz, gefälschte Systemnachricht oder nicht freigegebene externe Datei startet nichts (MI-11).
- [ ] Messziele aus §9.3 auf Windows und macOS gemessen (100 Chats, 10.000 Nachrichten) und mit Werten berichtet, nicht behauptet.
- [ ] Tastatur und Screenreader für Liste, Verlauf, Frage, Composer und Dialoge geprüft.
- [ ] Nutzerprobe mit den Szenarien aus §10; Befunde in der Spezifikation.
- [x] `npm run check` und relevante e2e grün; bestehende Qualitäts-Gates nicht abgeschwächt.

## Comments

- Fake-E2E ergänzt für Wiederanlauf nach einem Hauptprozess-Absturz, modellierten Checkout an der Git-Sperre, Kettenlimit über Chatgrenzen, ungültige Dateieingaben, fremde Umgebungsfenster und Tastaturbedienung mit zugänglichen Namen. Der Rückweg aus dem schmalen Verlauf fokussiert den zuvor gewählten Chat.
- Die Windows-Worktree-Suite meldete zuvor drei unbehandelte `FontFace is not defined`-Fehler. Ein lokaler Mock der Schriftfassung in dieser Testsuite beseitigt die Fehler. Alle zwölf bestehenden Assertions bestanden. Die eigentlichen Schrifttests werden weiterhin separat ausgeführt.
- Der [opt-in Lastlauf und die Nutzerprobe](../research/agent-inbox/lastmessung.md) sind beschrieben. Lastmessungen, Screenreader auf den Zielplattformen, menschliche Nutzerprobe und integrierte Abnahme folgen.

- Der erste gefilterte Fake-Lauf meldete vier Zeitüberschreitungen beim Klick auf die Inbox im ausgeblendeten Bereich „Work“ und einen ungültigen zusammengesetzten Textselektor in der Tastaturprobe. Die Fälle wählen jetzt den richtigen Seitenleistenbereich und verwenden auf Teilbereiche begrenzte Textselektoren.

- Vollständige Fake-Stufe: 178 von 200 Fällen bestanden. Fünf Inbox-Fälle meldeten nicht übertragbare Formulardaten, einen zusammengesetzten Textselektor, eine im Chat ausgeblendete Session-Übersicht oder eine Zählung über einen Einzeltreffer. Die Selektoren und der Weg über „Was dich braucht“ sind korrigiert. Die übrigen Fehler betreffen bestehende Bereiche und werden gegen den Ausgangsstand eingeordnet.
- Fake-Electron-E2E deckte Klonfehler durch verschachtelte Vue-Proxys beim Schreiben von Chats und Profilen auf. Die Renderer-Grenze validiert und kopiert jetzt Inbox-Schreibbefehle. Ein Store-Test prüft `structuredClone` für Chat, Nachricht, Entwurf und Profil sowie die synchrone Ablehnung durch die Bridge.

- Der integrierte Lauf `npm run check` scheiterte in `feste-texte.test.ts` (»expected [ …(7) ] to deeply equal []«) an einem Fehlertext des Journals, drei Modelltexten und drei Übergabeüberschriften. Das Journal liefert beim Ersetzen der Datei einen Grund. Die maschinellen Anweisungen verwenden feste englische Texte. Die Übergabeprüfung erkennt weiterhin die deutschen und englischen Überschriften aus den Katalogen.
- `ergebnisformen.test.ts` meldete acht neue Abweichler: `ChatWriteResult`, `ClaudePrintResult`, `DeliveryCommandResult`, `IgnoreChatResult`, `InboxBackgroundResult`, `InboxProfileOpenResult`, `InboxProfileWriteResult`, `InboxTranscriptResult`. Alle verwenden jetzt `Refused` mit einer geschlossenen Menge von Gründen. Die Ergebnisschemas und die Prüfung auf Ausnahmen blieben unverändert.

- Der integrierte Unit-Lauf meldete eine zu frühe Abfrage des Session-Verlaufs bei der IPC-Registrierung und drei abweichende Klassen im SSR-HTML von „Projekt einrichten“. Die Verlaufsschnittstelle wird erst beim Aufruf gelesen. Die SSR-Prüfungen berücksichtigen die gemeinsame Listenklasse; ihre Inhaltsprüfungen bleiben gleich.

- Der gezielte Fake-Lauf bestand 12 von 14 Inbox-Fällen. Die Grenzprobe wartete auf die Antwort eines Ersatz-Turns ohne Antwortmarker. Der Marker `INBOX_REPLY` gehört jetzt zum Testauftrag.

- Sichtvergleich bei 1280 und 1030 px: Leerzustand, Frage, Details, Neuer Chat, Agenten und Einstellungen. Punkt und Statusfarbe an Inbox-Zeile und Frage sowie Breite, Abschnittstitel und Fokus im Einstellungsdialog an den Clickdummy angeglichen.

- Alle 17 Fehler außerhalb der Inbox aus der vollständigen Fake-Stufe wurden am unveränderten PR20-Ausgangsstand `a4278d35` erneut beobachtet.
- Die Windows-Lastmessung erreichte nach dem inkrementellen Abgleich 940 ms p95 bei 20 von 20 Stichproben. Der Initialscan dauerte 81.049 ms. Beide abgebrochenen Vorläufe, alle Einzelwerte und die ausstehende macOS-Messung stehen im [Messprotokoll](../research/agent-inbox/lastmessung.md).

- Gezielte Fake-E2E: alle 14 Inbox-Fälle und der Fall zur Sichtprüfung bestanden. Die frühere vollständige Fake-Stufe war rot; alle 17 Fälle außerhalb der Inbox wurden am Ausgangsstand reproduziert. Die Windows-Lastmessung erreichte 940 ms p95. macOS-Messung, echte Screenreader-Prüfung und Nutzerprobe bleiben offen.

- Die abschließende Repository-Prüfung bestand mit 7.910 Tests in 664 Dateien und 32 übersprungenen Tests. Der Audit gegen a4278d35 meldete keine neuen Befunde. Der Standard-Audit bis main bleibt für die gesamten Änderungen von PR20 rot, ebenso am Ausgangsstand. Die Qualitätsgrenzen blieben unverändert.

- CI zu `16ca08c5`: Die Windows- und macOS-26-Prüfjobs bestanden Typprüfung, Lint, alle 664 Unit-Testdateien, Build, Budget und Qualitätsprüfung. Im Web-Rauchtest warteten Chromium und WebKit in `tests/web/smoke.web.mjs:52` vergeblich auf „1 läuft“. Der gezielte Chromium-Lauf auf dem unveränderten PR20-Ausgangsstand `a4278d35` reproduzierte denselben Timeout. Die Web-Fixture enthält drei laufende Sessions. [Prüfjobs](https://github.com/MichaelKayos/Minimap/actions/runs/48838176593).
- Beide [Electron-Jobs](https://github.com/MichaelKayos/Minimap/actions/runs/48838176536) wurden um das 15-Minuten-Joblimit während der Fake-Stufe abgebrochen. Die bis dahin gemeldeten Fehlschläge außerhalb der Inbox entsprechen den am Ausgangsstand reproduzierten Fällen. Windows bestand die sieben ausgeführten Inbox-Fälle bis zum Autopilot-Ersatztest (Fall 193 von 200). macOS erreichte Fall 164 und damit die Inbox-Fälle noch nicht. Für den abgebrochenen macOS-Prüfjob mit Standard-Node meldet GitHub keine Schrittergebnisse.

- Nachprüfung auf `427124dc`: Alle 14 Agent-Inbox-Fälle der Fake-E2E-Stufe bestanden auf Windows (`run-n1VuMQ`). Darunter Tastatur, sichtbarer Fokus und zugängliche Namen für Liste, Verlauf, Frage, Composer und Dialoge. Der Windows-Lastwert aus dem Messprotokoll bleibt 940 ms p95 bei 100 Chats und 10.000 Nachrichten. macOS-Lastmessung, echte Screenreader-Prüfung mit NVDA beziehungsweise VoiceOver und die Nutzerprobe bleiben offen. Die fehlenden Integrationen stehen in 12 und 13.

- Auf dem zusammengeführten PR20-Stand wartet der Absturztest vor dem Neustart auf den tatsächlichen Prozessausgang. Zuvor verlor die Suite beim Neustart das aktuelle Fenster und konnte die Pause nicht zurücksetzen. Danach bestanden alle fünf Härtungsfälle in `run-5KAaXJ`. Insgesamt 13 von 14 Inbox-Fällen bestanden. Nur der in 13 dokumentierte Autopilot-Wettlauf blieb im gemeinsamen Lauf offen. `quality:change` gegen `a71a585c` meldete keine neuen Befunde.

- Abschlussprüfung auf dem zusammengeführten Stand `27c2deaf`: Format, Typprüfung und Lint bestanden. Der vollständige Testlauf meldete Fehler in `ProjectSetup.test.ts`, `EnvironmentView.drawer.test.ts`, `templates.test.ts` und dem Setup von `win32.test.ts`. Anschließend endete Node unter Windows mit `0xc0000005` ohne Gesamtbericht. Die vier Dateien bestanden isoliert mit 73 Tests. Der Projekt-Setup-Timeout trat auch im unveränderten Checkout `a71a585c` auf. Produktionsbuild und Einstiegspaket-Budget bestanden getrennt, ebenso die Typprüfung des geänderten E2E-Gerüsts. Die Prüfung dieses Stands ist daher nicht als vollständig grün abgenommen.

- PR20-Abgleich mit `60f08cb2`: Die Typprüfung für Hauptprozess und E2E, 326 gezielte Tests, alle 14 Inbox-Fake-E2E-Fälle (`run-xG2UGO`) und `quality:change` bestanden. Für diese Prüfung wurde keine echte Claude-Session gestartet. macOS-Lastmessung, Screenreader-Prüfung, Nutzerprobe sowie die Integrationen aus 12 und 13 bleiben offen.

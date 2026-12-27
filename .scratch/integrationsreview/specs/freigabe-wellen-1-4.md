# Nachprüfung der Freigabekorrekturen · Wellen 1–4

**Stand 15. Dezember 2026.** [Ausgangsprüfung](Freigabepruefung-a59cd3420.md) · [Vereinbarungen und Abnahmekriterien](freigabe-plan.md) · [Prüfauftrag](stabilisierung-review.md)

## Kandidat und Verfahren

Basis `a59cd3420e661c8e3fd17af13a6904a09517fb42` nach PR #34 und #56. Geprüfter Quellstand `96d476a596c216c566d1d7fe4da49c026d451733`. Die anschließende Ablage von Tickets und Nachweisen ändert keine Anwendungs- oder Testdateien.

| Commit | Änderung |
|---|---|
| dc5d0255e | IR-06 und IR-10 nach gemeinsamer Abnahme geschlossen |
| cd713fdf4 | IR-04 mit Anwendungsende, Fenster und Umgebung, Regression im echten Electron |
| 28a7de92a | Struktur des Fensters und Diagnose des WebKit-Falls |
| bb3507172 | Gemeinsame Übergänge der Wellen 1–4 in Git-Dienst, IPC, Adaptern und Oberfläche. Gemeinsamer Commit wegen der typisierten Verträge |
| a2998e854 | Nachprüfung der Schreiber, Force Push und unversioniertes Verwerfen gesperrt |
| 96d476a59 | Verzeichnisidentität nach der letzten asynchronen Prüfung, erweiterte Gegenprobe und aktualisierte Antworten des Git-Ersatzes |

Windows 11 x64, Node 24.20.0, Git 2.48.1.windows.1, Electron 45.7.0. Temporäre lokale Repositories einschließlich eines lokalen Bare-Remotes, getrennte Profile, keine echten Anbieter oder externen Pushes. Für die unabhängigen Proben wurden Erwartungen vor dem Diff festgehalten. Die Fachprüfungen für G1/G2 und G3/G4 und die abschließende Prüfleitung haben die jeweiligen Produktänderungen nicht selbst umgesetzt. Die ausführenden Personen haben die Gegenbeispiele anschließend mit Regressionen nachgestellt. Teilproben mit simulierten Anschlüssen und Tests mit tatsächlichen Git-Wirkungen sind getrennt ausgewiesen.

## Umgesetzter Umfang und Gegenbeweise

| Fall | Ursprünglicher Ausgang | Nachprüfung und Grenze |
|---|---|---|
| G0/G1-A · IR-04 | Ablehnung bei Tabende, danach Fensterende trotzdem erlaubt. Im neuen Electron-Test schloss sich das Fenster vor der Rückfrage | Letzte Eingabe und Aufnahme bei Ablehnung erhalten. Gescheiterte Sicherung bietet Wiederholung, Weiterarbeiten oder Verwerfen nur der ungesicherten Änderungen. Im Test erzwang ein neueres Speicherformat die Ablehnung, nach Wiederholung und Wiederöffnung war „Nicht verlieren“ sichtbar. Keine Zusage für Stromausfall oder abgestürzten Renderer |
| G1-B/G4 · 19 | A gewählt, B eingefügt, B durch den alten Drop aus echtem Git entfernt | Kein Drop oder Pop, auch über frühere IPC-Aufträge. Nach Änderung keine Umleitung auf einen anderen Eintrag. Vorschau und Apply ohne Ersatzobjekte und mit voller ID. Ein späterer Einschub ändert das angewendete Objekt nicht. Apply behält den Stash. Die sichtbare ausgeklappte Liste wird auch bei Änderungen aus anderen Worktrees periodisch aktualisiert |
| G2 · 22 | Zwei Zugriffe aus Ordner und Unterordner liefen gleichzeitig auf demselben Index | Bei konkurrierenden Ressourcen höchstens eine aktive Wirkung, unabhängige Repositories nutzbar. Alternative Schreibweisen, ausgetauschte Ordner, umgeleitete Git-Umgebung und core.worktree mit zwei Testrepositories geprüft. Bestehende Beschränkung auf den Haupt-Checkout bleibt |
| G2 · 23 | Nach cancel, cancelPage und dispose während Upstream-Abfrage je ein Startversuch | Je null Starts. Gilt auch während der Git-Suche. Bei angefordertem Ende die Frist für Nachkommen und tatsächlichen Exit beachten. Erfolg ohne Signal bleibt Erfolg. Ungewisser Ausgang löst keine Wiederholung aus. Verlust des Prozessnachweises oder ungewisser Timeout kann die Reservierung bis zum Neustart halten |
| G3 · 20 | Switch trotz belegter Arbeitskopie. Bei abgewiesener Sitzungsabfrage ein ungewarnter Auftrag | Vorschau kennt unbekannten Zustand. Verbindliche Belegungsprüfung im Main. Genau eine Wirkung bei gültiger manueller Entscheidung. Keine Übertragung an Automatik oder zweite Anfrage. Auch bei abgebrochener oder veralteter Freigabe und später entfallender Teilbarkeit kein Start |
| G4 · 21 | A vorgelegt, Baum von A+B tatsächlich übernommen | Bestätigter Baum oder Ablehnung. Späte Vormerkung bleibt separat erhalten. Falsche Identität, geänderter Branch, anderer Elternstand, nachträglich gesetzte Richtlinien und verlorene Antwort getestet. Gemeinsamer Port mit Chat und Workflow. [ADR 0023](../../../docs/adr/0023-bestaetigter-commit.md) |
| G4 · 24 | Fehlt origin/HEAD, ging ein Löschauftrag für main an den Testanschluss | Kein Löschauftrag über Oberfläche oder Altvertrag. Auch die Löschregel aus remote.origin.push greift bei expliziter Refspec nicht. Test mit lokalem Bare-Repository und zusätzlicher Mirror-Konfiguration. Der explizite Branch bleibt erhalten. [ADR 0022](../../../docs/adr/0022-git-leiste-liest-und-schreibt.md) |

## Was die unabhängigen Prüfungen zusätzlich fanden

1. Zwei überlappende Versuche, Fenster und App zu schließen, konnten die Zustimmung des anderen Versuchs übernehmen. Beide Reihenfolgen schlugen zuerst fehl. Zustimmung ist jetzt an den konkreten Übergang gebunden. Nachprüfung erfolgreich.
2. Stille Kommandos konnten nach Abbruch während der Programmsuche noch starten. Ein PTY-Wurzelexit konnte außerdem der Beendigung von Kindern vorausgehen. Die Prüfung sitzt nun auch am tatsächlichen Start. Ein Kill-Auftrag allein widerlegt keinen erfolgreichen Exit.
3. Ererbte Git-Zielvariablen und core.worktree konnten einen anderen Ordner treffen. Status und Vorschau konnten bei refs/replace andere Daten zeigen als die spätere Anwendung. Getrennte reale Git-Gegenproben führten zur Bereinigung der Kindprozessumgebung, zum Vergleich der wirksamen Arbeitskopie, zur einheitlichen Behandlung von Ersatzobjekten und zur erneuten Projektprüfung vor der Referenzänderung.
4. Eine implizite Push-Konfiguration konnte eine Löschung auslösen. Der normale Push erhält nun eine nicht leere vollständige Quell- und Zielreferenz. Bei abgewiesenem Push keine automatische Eskalation. Der Test mit gewechseltem Branch während der alten Force-Push-Rückfrage ergab einen Start am falschen Ziel. Diese Funktion ist gesperrt.
5. Beim Verwerfen einer gemischten Auswahl konnte Git eine inzwischen im ausgetauschten Verzeichnis erstellte Datei löschen. Die reale Gegenprobe entfernte ursprünglich die neue Datei. Nun wird die gesamte Anfrage vor der ersten Änderung abgewiesen. Verfolgte Dateien allein bleiben unterstützt.
6. Wechsel der Belegung zu gesperrt während der Git-Prüfung erlaubte zuerst einen Wechsel. Nach Korrektur zeigten zwei Prüfungen null Starts. Eine weitere Gegenprobe tauschte die Arbeitskopie während der letzten Belegungsabfrage. Erstlauf ein Start, nach Korrektur null bei Tausch in der zweiten oder dritten Abfrage und genau einer bei unverändertem Ziel. Die unabhängige Prüfleitung bestätigte dies einschließlich spätem Widerruf von canShare und Seitenabbruch auf 96d476a59.

**Grenze.** Die Reservierung koordiniert Minimap innerhalb der Anwendung. Fremde Prozesse können nach der letzten Beobachtung Dateien, Referenzen oder Konfiguration ändern. Daraus folgt keine atomare Sperre gegenüber externen Programmen.

## Einschränkungen für die Produktabnahme

- Die Leiste bietet Stash-Erstellung, Vorschau und Anwendung ohne Entfernung. Pop und Drop bleiben gesperrt. Externe Änderungen an der Liste machen die alte Auswahl ungültig.
- Nur unterstützte bestätigte Commits. Für Erstcommit ohne Elternstand, nicht unterstützte Richtlinien und Amend den normalen Terminalweg verwenden. Commit und Push sind getrennte Entscheidungen.
- Keine Remote-Löschung und kein Force Push in der Git-Leiste. Bei abweichendem Push-Remote oder anders benanntem Upstream bleibt der Terminalweg. Für den Standardbranch sind Cache und letzter Abruf keine hinreichende Löschgarantie.
- Keine unversionierten Dateien oder gemischten Auswahlen verwerfen. Bereits verfolgte Dateien können separat verworfen werden.
- Ein bewusstes Verwerfen nach Speicherfehler lässt die vorige dauerhaft gesicherte Fassung erhalten. Bei einer offenen Studio-Frage wechselt der Hauptprozess nicht parallel auf einen zweiten Bestätigungsdialog. Bei festhängendem Renderer kann ein Eingriff über das Betriebssystem nötig werden.

Die Sperren sind der vereinbarte sichere Rückfall bei unbewiesener Integrität. Die zusätzlichen Einschränkungen für Force Push und unversioniertes Verwerfen entstanden aus den Gegenproben. Den reduzierten Funktionsumfang vor der Lieferung ausdrücklich abnehmen. M15–M17 bleiben angehalten.

## Prüfung und Erstläufe

Die erste Prüfung auf dem Ausgangsstand reproduzierte alle sieben Befunde. Die neuen Tests wurden vor den jeweiligen Korrekturen ausgeführt. Zusätzliche Gegenproben kamen während der unabhängigen Prüfung hinzu.

- Erster gemeinsamer Check während laufender Änderungen endete bei vier noch unformatierten Dateien. Zweiter Lauf meldete absolutePath in git-writer.ts und 402 statt 400 Zeilen in EnvironmentView.vue. Eine gezielte ESLint-Prüfung beanstandete außerdem den schreibenden IPC-Aufruf aus use-studio-draft.ts. Die Anwendung verwendet nun den bestehenden Pfadkonverter, eine eigene Fokusfunktion und die Bestätigung über den Store. Zwei überholte Prüfungen wurden im Lint-Schritt beendet, bevor sie dieselbe Abdeckung schreiben konnten.
- Die erste Änderungsprüfung ohne gemessene Abdeckung meldete 13 Befunde mit geschätztem CRAP, darunter kognitive Komplexität 18 in visible. Die Upstream-Prüfung ist seither getrennt. Entscheidend ist die erneute Prüfung mit Abdeckung des Endstands.
- Zwei neue Push-Proben trafen zunächst die kurze Standardfrist für Tests mit echten Prozessen. Mit derselben Frist wie bei den übrigen lokalen Git-Proben zeigte sich, dass das Testsetup durch zweimaliges Setzen des Upstreams den falschen Branch ausgewählt hatte. Getrennte Einrichtung und deterministische PTY-Antwort korrigierten die Probe. Der lokale Branch topic blieb trotz der Löschkonfiguration erhalten.
- Live-Prüfung in einem eigenen Profil mit dem temporären Projekt Testprojekt. In der Git-Leiste waren die Stash-Sperren und die Hinweise für Amend und den getrennten Push sichtbar. Genau ein Commit „Lokale Prüfung“, ein unveränderter Stash, sauberer Arbeitsstand. Die erste kurze Suche nach der neuen Verlaufszeile lief ab. Direkte Prüfung der Git-Historie und anschließende Sichtprüfung bestätigten den Commit ohne Wiederholung. Bei 319 Pixeln Leistenbreite kein horizontaler Überlauf. Dieser Durchgang fand vor den späteren Einschränkungen zu Force Push und Verwerfen statt.
- Browser während paralleler Änderungen zunächst 163/168, dann 167/168. Vite protokollierte zwischenzeitliche Syntaxfehler der in Bearbeitung befindlichen Sprachkataloge und einen verlorenen Seitenkontext. Die aktualisierten Kataloge wurden anschließend vollständig geprüft. Auf 96d476a59 bestanden 168/168 mit zwei Workern, einschließlich Chromium und WebKit mit 1100 und 380 Pixeln. Keine Wiederholung innerhalb der Suite. Die Ursache des ursprünglichen gehosteten WebKit-Timeouts bleibt unbewiesen. Die Breiten dieser Datei laufen nacheinander, Sichtbarkeit und Bedienbarkeit werden explizit geprüft. Nur bei Fehler bleibt eine Spur für den CI-Lauf erhalten.
- Erster Electron-Gesamtlauf 224 bestanden, ein Linux-Fall übersprungen und sechs Fehler in 23, 25 und 47. Die erwarteten Argumentlisten enthielten die inzwischen erforderliche Option --no-replace-objects nicht. Alle betroffenen aufgezeichneten Antworten einschließlich der Autopilot-Fälle wurden aktualisiert. Keine abgeschwächten Erwartungen.

### Abschlussläufe auf 96d476a59

| Prüfung | Ergebnis |
|---|---|
| npm run check | Exit 0. Format, Typen, oxlint, ESLint, 13.343 Tests in 1.323 Dateien bestanden. 40 Tests übersprungen. Build und Einstiegsbudget bestanden. Keine Funde für toten Code, Zyklen, Grenzen, Duplikate oder Funktionsgrenzen. Sechs Testworker, Windows-E/A getrennt |
| npm run quality:change -- --base a59cd3420 | Exit 0. Keine blockierenden Funde in der Korrektur gegenüber dem Merge |
| npm run quality:change -- --base f38244994 | Exit 0. Template und doppelter Git-Kopf aus dem Vergleich mit #34 bereinigt |
| npm run quality:change -- --base e6ab7522e | Exit 0. Gesamtvergleich mit der Basis vor #34. CSS-Hinweise und drei bestehende Warnungen zu fixtures/**/*.css und den Windows-Pixelprüfungen in browser-host und browser-viewports. Beide Pixelprüfungen hier aktiv |
| npm run test:web -- --workers=2 | 168/168 einschließlich des ursprünglichen Ausfalls, 9,1 Minuten |
| npm run test:e2e:parallel -- --jobs=1 | Neuer Build. 230 fake, 32 real, je eine Sprach- und Englischprüfung bestanden. 264 Erfolge, keine Fehler oder Einzelwiederholungen. Ein Linux-PTY-Fall unter Windows übersprungen. Auch die vormals roten Fälle 23, 25 und 47 bestanden |
| IR-10 mit MINIMAP_E2E_GREP „Start ohne Klick“ und --stage=fake --files=30-autopilot-start | Zehn zusätzliche Windows-Läufe mit isolierten Profilen und Fokus-Emulation. 60/60 bestanden. Einzelne Meldungen über fehlende Kurz-IDs bei den Gegenproben. Kein unzulässiger Start in den geprüften Abläufen |
| Live-App mit eigenem Profil, temporärem Projekt und lokalem Bare-Remote | Im abschließenden Lauf war das Verwerfen einer gemischten Auswahl gesperrt. Beide Remote-Löschknöpfe waren gesperrt. Nach Vormerken per eingeblendeter Zeilenaktion genau ein Commit „Geprüfter Baum“ ausschließlich mit demo.txt. neu.txt blieb unversioniert, der Stash blieb erhalten. Kein Versand an einen externen Dienst |

**Auslassungen.** 18 Unit-Fälle nennen Windows- bzw. Rechtebeschränkungen direkt im Protokoll. Die übrigen 22 wurden anhand von Tests und Fixtures zugeordnet. 18 hängen von System oder Dateisystem ab (Watcher 1, SDK-Ablage 4, Git-Dateien 1, Dateiprobe 1, Textdateien 3, Linux-Shell 3, Ordner 1, Umgebung öffnen 1, Speichern 3). Vier verlangen lokale Laufzeiten oder echte Anbieter (Claude-Laufzeit 1, echter Claude-Auftrag 1, Codex 2). Die Linux-Größenprüfung mit zwanzig PTYs ist an Linux gebunden. Keine zusätzliche Auslassung zum Bestehen der Suite eingeführt.

## Urteil der Nachprüfung

**Technische Abnahme der sieben Korrekturen im beschriebenen Umfang empfohlen.** Die unabhängige Prüfung meldete zunächst NO-GO für bb3507172 und für a2998e854. Die Umleitung während der letzten Belegungsabfrage war der letzte offene konkrete Gegenfall. Auf 96d476a59 bestätigte die Prüfleitung dessen Korrektur. Die früheren Nachweise und die Windows-Gesamtläufe unterstützen die Übergabe in die Prüfspalte. Die tatsächliche Abnahme der eingeschränkten Funktionen bleibt beim gemeinsamen Review.

**Keine Freigabe zur Veröffentlichung.** Für die technische Gesamtintegration fehlen die gehosteten Läufe auf diesem Stand. Die [alten main-Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/49396980612) für a59cd3420 endeten mit drei Fehlern und einem abgebrochenen Job. Der lokale Kandidat hat keinen GitHub-Lauf. Die früheren [Prüfungen von #56](https://github.com/MichaelKayos/Minimap/actions/runs/49397092012) und [Electron-/Paketjobs](https://github.com/MichaelKayos/Minimap/actions/runs/49397091834) betreffen einen anderen Stand.

| Kriterium | Stand und offene Nachweise |
|---|---|
| Datenerhalt | Verlustfälle auf Windows abgesichert. Release-QA prüft Migration, Rücksicherung und Paket-Upgrade auf Kopien je Zielsystem |
| Eigentum und Ausführung | Gegenproben der Korrekturen bestanden. Die interne Reservierung wirkt nur innerhalb Minimap. QA wiederholt die IR-10-Reihe auf macOS am Kandidaten |
| Produktwege | Teilstrecken aus den Suites und isolierten Gegenproben. Keine neue vollständige manuelle Abnahme aller acht Wege mit realen Anbietern. Produkt prüft die Einschränkungen und die unterstützten Studio-Quellen einschließlich Studio 23 |
| Engineering | Lokale Prüfungen bestanden. CI-Verantwortliche prüfen denselben Kandidaten auf den gehosteten Runnern einschließlich WebKit und belegen den ersten Ausgang |
| Plattformen | Paketbau, Installations- und Upgradeproben, Windows-PTY-Helfer im Paket, macOS arm64 mit Retina, Cmd und Gastfokus, experimentelles Linux x64 sowie Geräte- und Zugänglichkeitsnachweise offen. Kontoprüfungen nur separat autorisiert |

Keine automatische Zusammenführung oder Veröffentlichung. M15–M17 bleiben angehalten.

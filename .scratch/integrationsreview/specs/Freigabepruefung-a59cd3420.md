# Unabhängige Freigabeprüfung nach PR #34 und #56

**NO-GO für eine Veröffentlichung.** Beide Änderungen sind bereits integriert. Zwei nachgestellte Verlustfälle reichen jeweils für einen Stopp. Selbst vollständig grüne Standardläufe würden diese Gegenproben nicht entkräften. Keine Änderung an Implementierung, Tickets oder Freigabestatus. M15–M17 bleiben ausgesetzt.

## Prüfbasis

- [main nach #56](https://github.com/MichaelKayos/Minimap/commit/a59cd3420e661c8e3fd17af13a6904a09517fb42) mit Eltern `f382449941dfdb9924a5708a1eccea97041a215f` ([#34](https://github.com/MichaelKayos/Minimap/pull/34)) und `ee304aa1daa440705204743e3a66dfc259c6eb69` ([#56](https://github.com/MichaelKayos/Minimap/pull/56)).
- #34 hat denselben Dateibaum wie sein Kopf `d37a7a1202d43db776ee3a841f28714533602762`. Ausgangspunkt `e6ab7522e1221abfadb34924ab2b22e60a8cb638`. Insgesamt 2.576 geänderte Dateien, davon 265 im zweiten Schritt. Stichproben und Verhaltenstests, keine vollständige Einzelprüfung aller Dateien.
- Gegenüber dem Kopf von #56 ändern sich nur die beiden CI-Workflows, docs/electron-testing.md, vitest.config.ts und der Aufräumschritt in native-extensions.test.ts. Die Wiederholung betrifft das Entfernen eines temporären Ordners. Windows führt ausgewählte E/A-Tests getrennt aus. Die Anwendungsdateien sind identisch. Für die Laufzeit und Zuverlässigkeit der Prüfungen bleibt der Unterschied relevant.
- Separate Prüfleitung und Fachprüfungen mit frischem Kontext für Lebenszyklus, Daten und Standards. Erwartung und Gegenfälle aus .scratch/integrationsreview/specs/stabilisierung-review.md vor dem Abgleich mit den Ergebnissen. Isolierter Checkout, Windows 11 Pro x64, Node 24.20.0, Electron 45.7.0, Git 2.48.1. Abhängigkeiten über npm ci, Windows-Helfer lokal gebaut und vor den Prüfungen wieder auf den eingecheckten Stand gebracht. Keine privaten Profile, Live-Konten oder produktiven Remotes. Anbieter durch Testprogramme bzw. kontrollierte Schnittstellen ersetzt.
- Fundstellen beziehen sich auf den angegebenen Merge. Zusatzproben verwenden die produktiven Stores im Speicher, kontrollierte IPC-Antworten, echte Main-Dienste mit Testanschlüssen oder echte lokale Git-Repositories. Sie sind keine neuen eingecheckten Regressionstests. Bei der Wiederholung der Store-Proben wurde der Transformationscache umgangen.

## Standards

### P0 · IR-04 · Studio verliert den Entwurf beim Verlassen

**Beobachtung.** Einmal „Gesichert“ speichern, „Nicht verlieren“ eingeben, Speichern ablehnen. Beim Tab-Schließen das Verwerfen ablehnen. Der Store meldet korrekt ungesicherte Änderungen. Anschließend lässt der echte Verlassen-Mechanismus im Renderer die Anfrage app.leaveRequested(42) ohne weitere Rückfrage zu. Nach Ende des Komponentenbereichs ist der Entwurf leer und unsaved falsch. Eine neue Store-Instanz stellt nur „Gesichert“ wieder her. Der Fensterschluss wurde am Übergang zum Abbau simuliert.

**Beleg.** src/renderer/src/stores/browser-tabs.ts:261,353,395–417, composables/use-studio-draft.ts:21,40, stores/editing.ts:65,191–196 und src/main/windows/leave.ts:50. Die erfolgreiche Sperre für den einzelnen Tab reicht nur bis zum nächsten Verlassen der Umgebung.

**Nachprüfung durch Studio und Fensterverwaltung.** IR-04 offen halten. Dieselbe Entscheidung vor Tab-, Fenster-, App-Schluss und Umgebungswechsel verlangen. Sofortige und verspätete Fehler sowie erneute Änderung während des Speicherns prüfen. Nach Ablehnung muss der jüngste Text verfügbar bleiben. Nur bestätigtes Speichern oder ausdrückliches Verwerfen darf ihn freigeben. Im Paket zusätzlich schließen und neu öffnen.

### P0 · I5/I15 · Git-Leiste · Veraltete Auswahl löscht den falschen Stash

**Beobachtung.** A als stash@{0} auswählen. Vor der Ausführung B hinzufügen. Im temporären Repository standen B und A in der Liste. Die ursprüngliche Aktion stash-drop mit Index 0 meldete Erfolg. Danach blieb ausschließlich A mit unveränderter Objekt-ID. B war aus der Liste entfernt. Eine endgültige Unwiederbringlichkeit wurde nicht geprüft. Für Pop und Apply besteht derselbe Verdacht aufgrund der Positionsangabe.

**Beleg.** src/renderer/src/stores/git-stashes.ts:137–153, src/shared/git/action-args.ts:78–80, src/main/git/quiet-actions.ts und src/main/adapters/git-cli/git-write.ts:32–35. Echte lokale Git-Wirkung, keine simulierte Listenänderung.

**Nachprüfung durch Git.** Bestätigte Identität bis zur Wirkung absichern. Wenn sich die Zuordnung nicht sicher garantieren lässt, abbrechen und neu auswählen lassen. Jeweils Einfügen, Entfernen und Umsortieren vor Drop, Pop und Apply prüfen. Die nicht gewählte Arbeit muss unverändert bleiben.

### P1 · I4 · Belegung und fehlgeschlagene Abfrage

Ein aktiver nativer Schreiber blockierte im tatsächlichen Ordnerdienst den Workflow mit busy. Der Git-Dienst wechselte in derselben Arbeitskopie dennoch den Branch. Separat lieferte eine abgelehnte Abfrage sessionsInFolder im Renderer eine leere Liste. Der Branch-Store schickte genau einen switch ohne Warnung. Der Dienstversuch prüft die untere Schicht, der Store-Versuch die Bestätigung. Es gab keinen vollständigen Mausklicktest mit laufendem realem Anbieter.

src/main/ipc/routes/all.ts:303–312, src/main/app/compose.ts:247,269,365, src/main/ipc/routes/git-actions.ts:78–81 sowie src/renderer/src/stores/git-actions.ts:89–95 und git-branches.ts:81–82. Git und Sitzungsverwaltung müssen alle Schreiber berücksichtigen und unbekannte Belegung ausdrücklich behandeln. In zwei Fenstern mit Alias, nativer Session, Workflow und Abfragefehler prüfen. Erlaubte manuelle Ausnahmen an die einzelne bewusste Entscheidung binden. Keine Vererbung an Automatik.

### P1 · Umfang der Commit-Freigabe

Im Testrepo war A vorgemerkt. Der Baum hatte die ID `75413bafcc61c63b2bbf4a7c5d4ce1e0bfd3c243`. Nach Erstellung der Commit-Anforderung wurde auch B vorgemerkt. Der echte Dienst erzeugte erfolgreich einen Commit mit A und B, Baum `a8d705f02f6f3fde0476c946f5f22cc5fb58238c`. Der Auftrag übermittelt nur die Nachricht. Die zuvor sichtbare Auswahl ist nicht gebunden.

src/renderer/src/stores/git-commit.ts:66–70, src/main/git/quiet-actions.ts:17 und src/shared/git/action-args.ts:57. Die beiden ADRs 0022 haben unterschiedliche Geltungsbereiche. git-leiste-liest-und-schreibt erlaubt gewöhnliches Git einschließlich Hooks. bestaetigter-commit schützt Chat und Workflow. Kein Nachweis einer Regression in deren R-02-Pfad. Für die Leiste bleibt die übergreifende Zusage aus stabilisierung-plan.md:105 unerfüllt. Git und Produkt müssen den bestätigten Baum auch bei geänderten Dateien und Hooks gewährleisten oder die betroffene Aktion sperren. Commit und Amend mit Index- und HEAD-Wechsel nachprüfen, Signierung und Hooks berücksichtigen.

### P1 · I19 · Unbekannter Standardbranch

Ohne origin/HEAD ergibt die Auswertung defaultRemote=null. Mit diesem Zustand und bestätigtem Dialog sendete der echte Store delete-remote-branch für origin/main an den Testanschluss. Keine Remote-Löschung ausgeführt. src/shared/git/branches.ts:117–135, src/renderer/src/stores/git-branches.ts:215–236 und GitRemoteBranchesPane.vue:51,85. Git muss bei unbekannter oder veralteter Auskunft die geschützte Löschung verweigern. Fehlende, alte und gültige Referenz sowie löschbaren Nebenbranch prüfen.

### P1 · Git-Ticket 04 · Zwei Aktionen je Arbeitskopie

Zwei verzögerte Stage-Aufrufe über /repo und /repo/sub erreichten im Dienst gleichzeitig dieselbe simulierte Git-Wurzel. Beide meldeten Erfolg. src/main/git/git-actions.ts:112–124 prüft den Eingabeordner vor Auflösung der Wurzel. Git muss parallele Veränderungen an derselben physischen Arbeitskopie ausschließen. Gegenprobe mit zwei unabhängigen Worktrees und Freigabe nach Fehler.

### P1 · Abbruch während der Vorbereitung

Während die Statusabfrage wartete, jeweils cancel und cancelPage auslösen. Nach erfolgreicher verspäteter Antwort kam es in beiden Fällen zu je einem Startversuch am PTY-Testanschluss. Der Anschluss stoppte dort. Kein Push. src/main/git/git-actions.ts:92–102,134–137 registriert den Lauf erst nach der Vorbereitung. Git muss den Abbruch auch vor dem ersten Prozessstart wirksam machen. Nach Abbruch, Seitenwechsel und Fensterschluss jeweils null Starts verlangen, danach genau einen neuen erlaubten Start.

**Wartbarkeit.** Die Freigabe bei leerer Sessionliste wiederholt sich in git-branches.ts:81, git-stashes.ts:107 und git-sync.ts:96. Eine gemeinsame Entscheidung erleichtert die Prüfung des Fehlerfalls. Kein eigener Freigabestopper.

## Spec

**IR-06 · Abnahme empfohlen für direkte Agenten-PTYs und schreibende Workflow-Schritte.** Die gemeinsame Belegung schützt denselben physischen Checkout einschließlich Alias. Getrennte Worktrees, lesende Schritte und gewöhnliche interaktive Shells bleiben möglich. Der Lebenszyklus berücksichtigt das tatsächliche Ende. Wo der Prozess nicht sicher zugeordnet werden kann, bleibt der Schutz konservativ. Ein ausdrücklicher manueller Konfliktentscheid darf nur für getrennte Aufträge gelten. Grundlage sind die Register-, Ordner-, Workflow- und Neustarttests sowie die nachstehende Gegenprobe. Die Git-Leiste aus #56 hat eine eigene Lücke I4. Diese Abnahme ist keine Aussage über alle Schreiber der App.

**IR-10 · Abnahme als Untersuchungsauftrag empfohlen.** Die [Windows-Reihe](https://github.com/MichaelKayos/Minimap/actions/runs/49251477928/job/151522370166) und [macOS-Reihe](https://github.com/MichaelKayos/Minimap/actions/runs/49251477928/job/151522369480) belegen je zehn Durchgänge mit gleicher und frischer ID auf dem früheren Stand 92dd6ed37. Der Vergleich der betroffenen Autopilot-, Sitzungs-, Terminal-, Codex-, Ordner- und Startpfade sowie von tests/e2e/fake/30-autopilot-start.e2e.mjs mit dem Kandidaten ergab keine Änderungen. Auf a59cd3420 bestanden lokal alle sechs Fälle beim ersten Windows-Durchgang und in neun weiteren isolierten Durchgängen. Damit waren 60 von 60 Ausführungen ohne Retry erfolgreich. Kein verfrühter Start, nach Freigabe genau eine Kachel, unabhängige Kopie nutzbar, verknüpfte Session geschützt und Herkunft „automatisch“ erhalten. Die Kurz-ID-Meldung trat auch in bestandenen Gegenfällen auf. Die ursprüngliche macOS-Ursache ist nicht zweifelsfrei rekonstruiert. Die früheren Messreihen ersetzen keinen vollständigen macOS-Lauf auf dem Freigabestand.

Beide Tickets bleiben unverändert in verify. Die Abnahmeempfehlungen gelten für die formulierten Kriterien. Für #56 verletzen die Gegenproben I4, die sichere Ausführung der ausgewählten Stash-Aktion I15 und I19. Hinzu kommen IR-04 und die übergreifende Zusage für bestätigte Commits. Die Fälle unter Standards und Spec überschneiden sich.

### Kombinierte Proben auf a59cd3420 unter Windows

| Fall | Soll | Erstlauf und Gegenprobe | Ergebnis und Grenze |
|---|---|---|---|
| Autopilot bei manueller Arbeit | Keine geerbte Ausnahme, alle Blockaden einzeln wirksam | Zwei manuelle Schreiber nach einer Zustimmung. Während der Vorbereitung geänderte Fassung und aktive native Verknüpfung. Null CLI-Aufrufe, nach Angleichung mit weiter aktiver Verknüpfung wieder null, nach Bereinigung genau einer | Bestanden mit echtem Ordnerdienst und kontrolliertem Start |
| Übergabe bei Verbindungsverlust | Keine überholte Freigabe, höchstens eine Übernahme | Nach Vorschau Verbindung verloren, im zweiten Registerzugriff ebenfalls abgelehnt. Null Starts. Nach Klärung und ausdrücklicher Bestätigung genau einer, weitere Bestätigung abgelehnt | Bestanden mit zwei Registeransichten. Kein physischer Absturz zweier Fenster |
| Studio nach fehlgeschlagener Zuordnung | Nur Verknüpfung reparieren | Zwei gleichzeitige Reparaturen ergaben insgesamt einen Start, zwei Zuordnungsversuche einschließlich Erstfehler, null automatische Sendungen und null neue Notizen. Studio- und Markdown-Text erhalten | Bestanden in derselben offenen Umgebung. Der Abbau bei IR-04 bleibt davon getrennt |

### Acht Nutzerwege und Konfliktauflösung

| Weg | Erreichter Abschnitt und Grenze |
|---|---|
| Feature liefern | Board, Suche und Chat mit Ersatzdaten. Git-Leiste kann nachträglich vorgemerkte Inhalte aufnehmen. Kein echter Push |
| Visueller Fehler | Studio-Zuordnung reparierbar. Fehlgeschlagene Sicherung vor Verlassen verliert Text |
| Spezifikation | Eigene Markdown-Ergänzung nach Reparatur vorhanden. Kein vollständiger Live-Durchgang mit externem Anbieter |
| Parallel entwickeln | Ordnerkonflikt für Agenten und Workflow erkannt. Git-Wechsel und parallele Unterordnerzugriffe unzureichend geschützt |
| Autopilot | Revision, Verknüpfung, Freigabe und Herkunft geprüft. Keine Freigabe für unbeaufsichtigte produktive Starts erteilt |
| Workflow | Konflikt vor schreibender Aktion blockiert. Kein vollständiger externer Dienst geprüft |
| Unterbrechung | Übergabe ohne Doppelstart. Abbruch vor Git-Prozessstart und Verlassen bei Speicherfehler scheitern |
| Arbeitstag | Dateisuche und Fensterwechsel in Testabschnitten. Kein ganzer Arbeitstag mit mehreren realen Repositories |

Stichproben zu den Zusammenführungen betreffen Dateikopf und Seitenleisten, Suche über / und Mod+P bzw. Mod+K, getrennten Markdown-Link über Mod+Alt+K (preview/markdown-format.ts:32), Sprachkataloge und Vorrang von resolved (src/shared/workflow/config.ts:198). Der Electron-Fall 18-datei-suchen öffnete die Suche mit / und zeigte den Treffer. Die zusätzliche Git-Spalte und bedingte Darstellung in EnvironmentView.vue betreffen die Struktur der rechten Seitenleiste. Die Qualitätsprüfung beanstandet jetzt das Template. Eine echte Cmd-Tastatur, Retina und Gastfokus sind damit nicht geprüft.

## Nachweise und Grenzen

Stand 14.12.2026 gegen 23:28 Uhr MEZ. origin/main erneut mit git ls-remote bestätigt. Keine Wiederholung auf GitHub ausgelöst.

| Stand | Ausgang und Beleg |
|---|---|
| [#34 Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/49306460249) und [Electron](https://github.com/MichaelKayos/Minimap/actions/runs/49306460266) | Zuletzt 4 + 15 Jobs grün nach Wiederholungen. Der anschließende Lauf auf f38244994 wurde abgebrochen |
| [#56 Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/49397092012) | Browser grün. Windows und macOS Node 26 scheitern bei EnvironmentView.vue:224. Weitere macOS-Prüfung läuft |
| [#56 Electron und Pakete](https://github.com/MichaelKayos/Minimap/actions/runs/49397091834) | Drei Windows-Teile sowie Windows-x64- und Linux-x64-Paket grün. Drei macOS-Teile wartend |
| [main nach beiden Merges](https://github.com/MichaelKayos/Minimap/actions/runs/49396980612) | Drei Fehler, ein wartender macOS-Job. Dieser Push-Lauf enthält keine eigenen Electron- oder Paketjobs |
| [Windows](https://github.com/MichaelKayos/Minimap/actions/runs/49396980612/job/152036187868) und [macOS Node 26](https://github.com/MichaelKayos/Minimap/actions/runs/49396980612/job/152036187185) auf main | 13.309 bestanden und 27 übersprungen bzw. 13.303 bestanden und 31 übersprungen. Beide scheitern anschließend in fallow health am Template |
| [Browser auf main](https://github.com/MichaelKayos/Minimap/actions/runs/49396980612/job/152036186677) | 167/168. Windows WebKit 1100 × 740, tests/web/native-git.web.mjs:12. Der Klick auf „Stage · Entire file“ erreichte das Zeitlimit von 30 s. Der Locator fand den Knopf. Chat mit Testtransport, kein Nachweis einer Ursache in der Git-Leiste |

### Lokale Erstläufe auf dem Merge

- `npm run check` mit MINIMAP_TEST_WORKERS=6 und MINIMAP_SERIAL_IO=1 einschließlich node-io. 1.313 Dateien bestanden, zwei übersprungen. 13.286 Tests bestanden, 40 übersprungen. Lokale Anbieter-Laufzeiten gehören zu den ausgelassenen Tests. Lokale und gehostete Anzahlen unterscheiden sich, die Differenz ist nicht vollständig abgeglichen. Format, Typen, Lint, Build und Einstiegsbudget bestanden. Exit 1 bei fallow health. Die kognitive Komplexität von EnvironmentView.vue:224 beträgt 16.
- `npm run quality:change -- --base e6ab7522e1221abfadb34924ab2b22e60a8cb638` und `npm run quality:change -- --base f382449941dfdb9924a5708a1eccea97041a215f` jeweils Exit 1. Beide melden das Template sowie ein Duplikat in GitDiffPane.vue:35–39 und GitRemoteBranchesPane.vue:36–41. Der zweite Vergleich grenzt beides auf #56 ein. CSS-Hinweise sind Warnungen. Der gesamte Vergleich warnt zusätzlich vor fixtures/**/*.css und zwei Windows-spezifischen Pixelprüfungen in browser-host und browser-viewports. Beide waren auf diesem Windows-System aktiv.
- `npm run test:web -- --workers=2` mit Chromium und WebKit, 168/168. Danach `npm run test:web -- --project webkit --workers=1 --repeat-each=3 tests/web/native-git.web.mjs`, 6/6 über zwei Breiten. Der gehostete Erstfehler bleibt ungeklärt.
- `npm run build:e2e` und `node tests/e2e/run.mjs --stage=<Stufe>` jeweils erfolgreich. fake 230 bestanden, ein Linux-spezifischer PTY-Größentest ausgelassen. real 31 bestanden mit echter Plattform und nachgebauter CLI, sprache und englisch je einer. Insgesamt 263 bestanden. Im Sprachlauf meldete der Renderer die unbekannte CSP-Direktive webrtc. Kein Funktionsnachweis dieser Direktive. Anschließend neunmal mit MINIMAP_E2E_GREP „Start ohne Klick“ und `--stage=fake --files=30-autopilot-start` für IR-10.

## Freigabekriterien und erneute Prüfung

| Kriterium | Urteil | Verantwortlicher Bereich und erforderlicher Nachweis |
|---|---|---|
| 1 Datenerhalt | Fehlgeschlagen | Studio und Git müssen beide P0-Gegenproben bestehen. Zusätzlich Ablehnung und verzögerte Speicherung, Migration und Rücksicherung auf Kopien sowie Neustart bei ungewisser Sendung prüfen |
| 2 Eigentum und Ausführung | Fehlgeschlagen | Git und Sitzungen müssen Belegung, Abbruch, Aktionsidentität, Arbeitskopie und bestätigten Baum über die gesamte Aktion absichern. IR-06 und IR-10 als Regressionen behalten |
| 3 Produktwege | Fehlgeschlagen | Produkt und Studio müssen Verlassen und Rückkehr mit ungesichertem Text prüfen. Sichere Git-Aktionen nachweisen. Studio 23 mit vollständiger nativer Rückmeldung getrennt prüfen |
| 4 Engineering | Fehlgeschlagen | Oberfläche und CI müssen Template und Duplikat ohne Lockerung der Grenzen bereinigen, WebKit mit Trace unter CI-Bedingungen prüfen und auf derselben neuen SHA alle regulären Prüfungen sowie beide Änderungsvergleiche abschließen |
| 5 Plattformen | Nachweis unvollständig | Release-QA muss Pakete und Upgrade für Windows x64 samt PTY-Helfer, macOS arm64 samt Retina, Cmd und Gastfokus sowie experimentelles Linux x64 am Freigabestand belegen. Zugänglichkeit, Wiederherstellung und separat autorisierte Kontoprüfungen stehen aus |

**Reihenfolge.** Zuerst Verlustfälle, dann Git-Schutz und Lebenszyklus, parallel dazu Ursachen der Qualitäts- und Browserfehler klären. Anschließend neuen Kandidaten festhalten, Gegenproben und alle fünf Kriterien unabhängig neu bewerten. Eine bedingte Freigabe ist bei offenen Datenverlustfällen ausgeschlossen.

**Einordnung.** Vier Abweichungen von dokumentierten Git-Regeln (I4, I5/I15, I19 und Ticket 04), ein zusätzlicher Abbruchfehler und eine nicht blockierende Wiederholung der Freigabelogik. IR-04 und der Konflikt um den bestätigten Baum betreffen die übergreifenden Zusagen. Das automatische Duplikat im Änderungsvergleich ist ein separater technischer Befund.

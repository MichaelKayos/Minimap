Unabhängige Prüfungen · A – project_ui_a · B – project_ui_b

# Minimap · Projektprüfung 75dcec31

Nach .claude/skills/ui-clickdummy/SKILL.md. 22/40 vor dem Durchgang, akzeptabel. Stand vom 12. Dezember 2026.

| Heuristik | Punkte | Nächster Punkt |
| --- | --- | --- |
| 1. Systemstatus | 2/4 | F2, F3, F4 → 3 |
| 2. Sprache und Welt | 3/4 | F14, F15 → 4 |
| 3. Kontrolle | 2/4 | F1, F5 → 3 |
| 4. Konsistenz | 2/4 | F6, F7, F8 → 3 |
| 5. Fehlervermeidung | 2/4 | F2, F9, F10 → 3 |
| 6. Wiedererkennen | 2/4 | F4, F7, F11 → 3 |
| 7. Effizienz | 2/4 | F5, F12, F13 → 3 |
| 8. Reduktion | 3/4 | F16, F17 → 4 |
| 9. Fehlerbehebung | 2/4 | F2, F3, F18 → 3 |
| 10. Kontexthilfe | 2/4 | F18, F19 → 3 |

## Eigenständigkeit

Die gemeinsame Freigabe am Diff, erhaltene Entwürfe während der Anmeldung und die genaue Cache-Bestätigung entsprechen Minimap. Die beiden Felder erfüllen Q135. Die Übersicht weicht von den vorhandenen Komponenten ab. Fehlende Zustände beim Abbruch beschädigen das Vertrauen stärker als Farbe und Typografie.

Der Quelldetektor meldete keine Treffer. Auf drei gerenderten Ansichten bei 1030 px meldete der Browser fünfmal Grau auf Farbe (5,66:1) und einmal eine geringe Größendifferenz (13 gegen 16 px mit Gewichtung). Diese sechs Hinweise entsprechen den App-Werten. Alle zehn gemeinsamen CSS-Module stimmen nach Normalisierung der Zeilenenden. Spätere Überschreibungen ändern trotzdem die Maße.

## Priority Issues

1. **F2, F3, F6** Bekannte Sperren vorab behandeln, damit niemand zuerst den Zugriff verliert. $impeccable harden
2. **F1, F20** Entwürfe und mehrere Rückgaben erhalten. $impeccable harden
3. **F9, F10** Bezugsstand und Quelle zuverlässig weiterführen. $impeccable clarify
4. **F4, F5, F7, F25** Zähler, Raster und Tabelle der App einsetzen, Filter ohne Ansichtsverlust. $impeccable layout
5. **F22** Datenverlust und Sicherungsgrenze getrennt vom Cache prüfen. $impeccable harden

## Personen und Belastung

Drei von acht Kriterien verfehlt. Gruppengröße, visuelle Priorität und Menge gleichzeitig verfügbarer Optionen belasten bei 55 Sessions, sieben Statusoptionen, fünf Menüaktionen und ungruppierten Suchtreffern. Eine von zehn Freigaben ist im ersten Bild erkennbar. Alex verliert beim Filtern die Teilung. Sam fehlt der Bezug zwischen Teiler und Feld. Riley verliert beim Abbruch den Entwurf. Die Entwicklerin mit parallelen Agenten verliert eine frühere Rückgabe. Die Schwärzung gibt Sicherheit, die erst nachträglich gesperrte Übernahme mit der Anzeige „Bereit“ nimmt sie wieder.

## Weitere Beobachtungen und Fragen

Das englische Konto und die redundante Zweigangabe verdienen kleine Korrekturen. Wie direkt soll der Sprung zu wartenden Sessions sein? Welche persönlichen Entwürfe soll ein Abbruch erhalten?

## Seit der ersten Prüfung

Die folgenden IDs gehören zur Vorgängerversion 6654c36a. Grundlage des Abgleichs ist 75dcec31 vor dieser zweiten Überarbeitung.

- F1 Konto behoben, F2 sichtbares Ziel behoben, F3 Aktivität behoben, F4 Freigabe teilweise behoben (Zugriffsgrund), F5 Zielkennzeichnung behoben, F6 Rückrichtung teilweise behoben (Befunde).
- F7 Status teilweise behoben, F8 Tastatur teilweise behoben (Rückfokus), F9 Ticketnotation behoben, F10 Filter teilweise behoben (Ansichtswechsel), F11 Diff-Format behoben, F12 Rechteübersetzung behoben.
- F13 lange Titel behoben, F14 Abhilfe teilweise behoben (Reaktivierung), F15 Workspace behoben, F16 Tastaturversand behoben, F17 getrennte Optionen behoben, F18 Teilung teilweise behoben (Baumfilter), F19 Überschriftenfolge behoben.

## All Findings

| ID | P | H | Where | What | Fix |
| --- | --- | --- | --- | --- | --- |
| F1 | P1 | 3 | HTML · Ticketstart | Escape verwirft den bearbeiteten Entwurf. | Je Einstieg erhalten und ausdrücklich verwerfen. |
| F2 | P1 | 5 | HTML · Wechsel | Deaktivierter Anbieter sperrt die Übernahme erst nach Freigabe. | Vor jeder Unterbrechung und Freigabe prüfen. |
| F3 | P1 | 1 | HTML · Einrichtung | Claude ohne Installation erscheint bereit. | Verfügbarkeit zentral auflösen. |
| F4 | P1 | 1 | HTML · Stress | Eine von zehn Freigaben im ersten Bild. | Anzahl als Statusfilter. |
| F5 | P1 | 3 | HTML · Baum | Filtern ersetzt den Workspace. | Anordnung und Ansicht erhalten. |
| F6 | P1 | 4 | HTML · Archiv | Archivierte offene Freigabe ist nicht mehr steuerbar. | Aktive Entscheidung zugänglich halten. |
| F7 | P2 | 4 | HTML · Liste | Bei 700 px fehlen Anbieter, Art, Ticket und Zweig. | Kompakte zweite Zeile. |
| F8 | P2 | 4 | HTML · Wechsel | Ausgabe hängt am Beispiel statt an der Art. | Gleiches Gespräch passend zur neuen Oberfläche zeigen. |
| F9 | P1 | 5 | HTML · Übergabe | Fester Prüfstand verschwindet in den Zieldetails. | Revision und Umfang als Bindung führen. |
| F10 | P1 | 5 | HTML · Vergleich | Richtungswechsel schreibt unveränderte Befunde einer anderen Quelle zu. | Befunde aus der Quelle ableiten. |
| F11 | P2 | 6 | HTML · Suche | Suchtreffer lassen den Bezug weg. | Art, Worktree und Ticket zeigen. |
| F12 | P2 | 7 | HTML · Fokus | Rückkehr zur ersten gleichnamigen Aktion. | Konkreten Auslöser wiederfinden. |
| F13 | P2 | 7 | HTML · Teiler | Feldbezug und Grenztasten fehlen. | aria-controls, Home, End und Schrittweite übernehmen. |
| F14 | P3 | 2 | HTML · Konto | Profil auch im Englischen. | Profile übersetzen. |
| F15 | P2 | 2 | SPEC · Zustand | Zugriff als Auftragsstatus geführt. | Unbekanntes und Freigabe getrennt von bestätigter Arbeit zeigen. |
| F16 | P3 | 8 | HTML · Rahmen | Start und Suche bis zu dreifach. | Überzählige parallele Einstiege zurücknehmen. |
| F17 | P3 | 8 | HTML · Entwurf | Zweig zweimal im Dialog. | Beim Ticket belassen. |
| F18 | P2 | 9 | HTML · Zugriff | Fehlender Login als unklarer Besitz. | Grund und passende Aktion anbieten. |
| F19 | P2 | 10 | HTML · Installation | Claude hat nur eine Versionsprobe. | Installationshilfe ergänzen. |
| F20 | P1 | 3 | HTML · Rückgabe | Zweite Rückgabe überschreibt den ersten Auftrag. | Getrennte Einträge je Session erhalten. |
| F21 | P2 | 5 | HTML · Rückgabe | Leere Nachricht kann scheinbar gesendet werden. | Knopf bis zur Eingabe sperren. |
| F22 | P1 | 6 | HTML · Speicher | Verlust lokaler Originale nicht darstellbar. | Sicherung und verbleibende Lücke simulieren. |
| F23 | P2 | 4 | HTML · Deaktiviert | Einrichten aktiviert still. | Reaktivierung kenntlich machen. |
| F24 | P2 | 6 | HTML · Session-Info | Aufwand, Startzeit und Verbindung fehlen. | Werte behalten und Quelle kennzeichnen. |
| F25 | P2 | 4 | HTML · Übersicht | Eigene Rastermaße ersetzen App-Regeln. | SessionOverview, OverviewTop, StatusCounts und Tabellenstile verwenden. |
| F26 | P2 | 6 | HTML · Projektregeln | Kein sichtbarer Sammelzustand für zwölf Sessions eines Tickets oder leere Gruppe. | Begrenzte Vorschau und Weg zur vollständigen Gruppe. |
| F27 | P2 | 3 | HTML · Ansicht | Ansichtswechsel vergisst Filter und Hash führt in alte Szene. | Filter erhalten und reproduzierbare Zustände verlinken. |
| F28 | P2 | 1 | HTML · Prototyp | Profilwechsel fehlt im Protokoll. | Simulierte Ziele statt Eingaben protokollieren. |

## Nachprüfung nach dem Korrekturdurchgang

[Clickdummy](clickdummy.html) · [Stress](clickdummy.html#scene=stress) · [Tabelle](clickdummy.html#scene=list&data=stress&ticket=84) · [Board](clickdummy.html#scene=board&data=stress) · [Verlust](clickdummy.html#scene=loss)

Bewertung und Befundnummern oben beziehen sich auf 75dcec31. Keine neue Punktzahl für den überarbeiteten Entwurf.

| Sichtbarer Stand, Höhe 900 px | Vorher | Nachher |
| --- | --- | --- |
| Vollständige Session-Kacheln bei 1280 / 1030 / 700 px | 6 / 6 / 6 | 3 / 1 / 1, zusätzlich je eine Startkarte |
| Höhe der Rasterzeile | 178 px | 240 px |
| Freigaben im Stressfall | 1 sichtbar, Summe fehlt | 10 im anklickbaren Zähler, 10 Treffer |
| Details der Tabelle bei 700 px | Titel, Status | Zusätzlich Ticket, Anbieter, Art, Arbeitszweig |
| Zugängliche Höhe für Chat / Terminal bei 1280 px | 644 / 615 px | 660 / 631 px |
| Primäre Schaltflächen im geteilten Startknopf | 2 | 1 |
| Höhe einer Ticketkarte bei 700 px | Kein Vergleich mit #84 möglich | 226 px bei 0, 1, 2 und 12 Sessions |

**Abgleich mit dem Projekt.** Die eingebetteten CSS-Blöcke für die gemeinsamen Stile und die verwendeten Komponenten wurden mit den Quellen verglichen. SessionOverview, OverviewTop, StatusCounts, TileFacts, NewSessionCard, Übersichtstabelle und Archivliste liefern jetzt die Regeln für diese Ansichten. Die Spaltenzahl folgt dem Mindestmaß von 428 px. Der geringere Durchsatz im Raster ist ein bewusster Preis für die Übereinstimmung mit der App. Für viele Sessions ist die Tabelle schneller zu überblicken. Das Board ist eine begrenzte Simulation der Ticketbezüge, kein vollständiger Nachbau des Workflow-Boards.

**Durchgeklickt.** Namen und Nachricht bei #42 eingeben, abbrechen, wieder öffnen, verwerfen. Filtern bei zwei Feldern. Deaktivierung und gesperrter Wechsel vor der Freigabe. Erststart ohne Installation, Login, Rechte, feste Revision bei der Übergabe, Vergleich in beiden Richtungen, leere Nachricht und doppelte Rückgabe. Suche nach #84, Filter über Ansichtswechsel und Reload, Board-Gruppe, Archiv, Tastaturteiler, Reset, Cache und Wiederherstellung. Der Weg zum kontrollierten Terminalwechsel ist simuliert. Ein Seitenwechsel in den Beispielen ist kein Test zweier unabhängiger Betriebssystemfenster.

**Sichtkontrolle.** Skript vor Aufnahmen mit Node geprüft. Impeccable-Aufnahmen im Stressfall mit 1280, 1030 und 700 Pixeln Breite gesichtet, ergänzend Workspace, Startdialog, Tabelle, Suche, Board und Speicher. Ein zusammengesetzter URL-Hash wurde vom Windows-Launcher am & getrennt. Die gewünschten Kombinationen für Board, Tabelle und Suche wurden deshalb direkt in Playwright Chromium aufgenommen und kontrolliert. Der Quelldetektor meldete nach der Korrektur keine Treffer. Die Laufzeitmessungen des Detektors oben stammen von vor der Korrektur.

**Offen.** F15 bleibt eine Produktfrage. Die Detailansicht trennt unbekannten Auftragsstand und freigegebenen Zugriff. Der Clickdummy verwendet für kompakte Anzeigen noch gemeinsame Wörter für Sonderfälle. Für die spätere Implementierung das Verhältnis zu den vier regulären Statuswerten in PRODUCT.md abstimmen. Entwürfe bleiben im aktuellen Beispiel im Arbeitsspeicher. Links stellen die gewählte Beispielsituation und Standardfilter wieder her, keine persönlich eingegebenen Nachrichten. Keine echten Provider, keine produktiven Dateien, kein Screenreader und kein Electron-Paket geprüft. Nutzerabnahme offen.

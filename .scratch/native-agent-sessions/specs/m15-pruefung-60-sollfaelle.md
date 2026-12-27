# Ticket 60 · Sollfälle vor Codelektüre

Festgehalten vor jeder Lektüre von `src/`, `tests/`, Diffs und Commits. Grundlage: Ticket 60, Abnahmekriterien 49–59, 74, 75, Spec M15, Plan „Zehn Nutzerwege“, D01–D54, Clickdummy-README, ADR 0027–0032, GLOSSARY.

Prüfart: **U** Unit- oder Wegtest · **E** E2E im isolierten Profil · **L** Livecheck mit `npm run live` (eigenes Profil, keine Nutzersessions) · **A** nur mit echtem Anbieter. Jeder Fall nennt zusätzlich, was **nicht** geschehen darf.

## Weg 01 · Anlegen

**S-01 Leerer Stand und erste Aufgabe.** Vor: Projektordner ohne Repository, kein Netz, kein Teamkonto. Schritte: Vorlage wählen, Stand anlegen, rechte Kurzansicht öffnen, „Aufgabe anlegen“, Priorität setzen, Minimap neu starten. Soll: zuerst „Noch keine Aufgaben“ ohne Balken; danach Zähler 1 und Priorität sichtbar; nach Neustart Inhalt und erste Revision lesbar. Nicht: Balken bei 0 Aufgaben, Datei im Projektordner, Netzzugriff. Bezug: D42, 49.3, 49.4, 54.3. Prüfung: E, L.

**S-02 Getrennte Identitäten.** Vor: zwei Projekte, ein Projekt mit verknüpftem Worktree, ein unabhängiger Klon derselben Remote. Schritte: in beiden Projekten „Plan“ anlegen, im selben Projekt zweiten Stand anlegen, Ordner unklar verschieben. Soll: vier stabile getrennte IDs; Worktree sieht denselben Bestand, Klon nicht; nach unklarem Umzug manuelle Wiederverknüpfung angeboten. Nicht: automatische Verbindung, Überschreiben eines gleichnamigen Stands. Bezug: D02, D30, 49.1, 49.2. Prüfung: U, E.

**S-03 Ungültige und neuere Daten.** Vor: Bestand mit beschädigtem Datensatz und einem Datensatz mit höherer Formatversion. Soll: beschädigter Teil fällt kontrolliert auf Vorgabe zurück, App startet; neuerer Datensatz byte-gleich unverändert. Nicht: Absturz, Migration oder Überschreiben des neueren Formats. Bezug: 49.4, ADR 0028. Prüfung: U.

**S-04 Struktur nach Neustart.** Schritte: Abschnitt umbenennen, verschieben, ausblenden, wieder einblenden, eigenen Abschnitt anlegen, Vorlage ändern, Neustart. Soll: Identität, Inhalt und Rechte erhalten; eigener Abschnitt „Privat“ ohne Automatik; bestehender Stand unverändert. Nicht: Ausblenden ändert Rechte. Bezug: D16, D17, D34, 54.1, 54.2, 54.5. Prüfung: U, E.

## Weg 02 · Arbeitskopie und D46

**S-05 Alter gespeicherter Worktree-Einstieg.** Vor: Profil aus Vorversion mit gespeichertem Ribbon-Wert `worktrees`. Schritte: starten; danach Befehl `go-worktrees`, Suchtreffer eines Worktrees, Menüeintrag. Soll: jeweils „Arbeitsstände“ mit aufgeklappter Worktree-Gruppe und Fokus auf passender Zeile; andere gespeicherte Bereiche behalten ihre Identität. Nicht: leere Seite, zweiter Ribbon-Eintrag, doppelter Suchtreffer. Bezug: D46, ADR 0032, 74.3. Prüfung: E (vorbelegtes Profil), L.

**S-06 Leeres Profil.** Vor: frisches Profil, Projekt mit Hauptordner und zwei Worktrees, keine Stände. Schritte: Ribbon breit und schmal, Deutsch und Englisch; zusätzlich Ordner ohne Repository und fehlende Arbeitskopie. Soll: nur „Arbeitsstände“ / „Work Contexts“; Hauptordner und Worktrees mit Zustandswort, Zähler, aktiver und aktueller Zeile, Ticketfortschritt und Session-Einstiegen erreichbar; lokale Stände bleiben erreichbar; Filter verlieren keinen Worktree dauerhaft. Nicht: verschobene Positionen oder Kurzbefehle anderer Bereiche. Bezug: D46, 74.1, 74.2, 74.4. Prüfung: E, L.

**S-07 Vorschau gegen aktuelle Kopie.** Vor: aktuelle Kopie feature/git-panel. Schritte: Zeile main wählen, Stand zuordnen, Zuordnung lösen. Soll: Vorschau zeigt main, „Aktuelle Arbeitskopie“ bleibt feature/git-panel; nur „Als Arbeitskopie wählen“ wechselt; Verknüpfung in beiden Richtungen auffindbar. Nicht: Kontextversand, Git-Dateiänderung, Prozessverschiebung, Änderung von Besitzer, Ticketstatus oder Rechten. Bezug: D46, 75.1, 75.2. Prüfung: E, U.

**S-08 Frühere Worktree-Aktionen einschließlich Sperren.** Schritte: Öffnen, Pfad kopieren, Terminal, Vorbereiten, Zusammenführen, Aufräumen, Worktree entfernen, fehlenden Eintrag entfernen, jeweils auch im gesperrten Zustand (laufende Session, ungesicherte Änderungen); Pfad durch neue Kopie ersetzen; Neustart. Soll: bisherige Dialoge, Verfügbarkeit und Sperrbegründungen unverändert; Hauptordner nie entfernbar; Entfernen des Worktrees lässt Stand bestehen und umgekehrt; nach Neustart veralteter Verweis gekennzeichnet. Nicht: Zuordnung oder Datei- und Exportziel gehen auf die neue Kopie über. Bezug: D46, 57.1, 75.4, 75.5. Prüfung: E, Abgleich mit bisherigen Worktree-E2E.

**S-09 Sessionstart je Ort.** Schritte: neue Session im Hauptordner, im bestehenden und im neuen Worktree, je mit und ohne Stand; Projektwechsel und Zurück. Soll: jeweils richtiger Arbeitsordner; bei mehreren Treffern explizite Auswahl; verspätetes Testergebnis bleibt der ursprünglichen Ausführung zugeordnet. Nicht: stiller Ordnerwechsel. Bezug: D31, 75.3, 75.6. Prüfung: E mit Fake-Anbieter; tatsächlicher Prozessordner **nur mit echtem Anbieter** (A).

## Weg 03 · Aktivieren

**S-10 Nativer Schnellstart.** Vor: Standard „Nativ“. Schritte: „+ Neue Session“, in „Teile deine Gedanken“ fokussieren, nichts senden. Soll: rechter Bereich ohne Zwischendialog, Detailseite sichtbar, Anhang „Kontext angehängt“ mit Name und Fassung. Nicht: Anbieteraufruf (Fake zählt 0 Aufträge); Terminal-Standard und erweiterte Optionen verändert. Bezug: D47, 58.1. Prüfung: E, L.

**S-11 Einmalige Übermittlung.** Schritte: Anhang aufklappen, „Mit Kontext senden“, zweite Nachricht senden; getrennt Abbruch und leere Eingabe. Soll: Grundkontext genau einmal mit dem ersten Auftrag; Kennzeichnung „Verwendet · V…“ mit der gesendeten Fassung; Vorschau enthält nur freigegebene Ziele, Prioritäten, Entscheidungen, Aufgaben, Kurzfortschritt. Nicht: erneute Beigabe, Versand bei Abbruch oder leerer Eingabe. Bezug: D22, 58.2, 58.5, 58.6. Prüfung: U, E; Inhalt beim Anbieter A.

**S-12 Widerruf vor Versand.** Vor: vorbereiteter Anhang. Schritte: in zweitem Fenster oder unter Freigaben Sessionfreigabe bzw. Abschnitt widerrufen, dann senden. Soll: Versand mit Anhang gesperrt oder Anhang entfernt, erneute Prüfung verlangt; Widerruf wirkt vor der nächsten Aktion. Nicht: Übermittlung widerrufener Inhalte, Versionsbeleg. Bezug: D54 (Widerruf vor früherer Freigabe), 51.3, 58.2. Prüfung: U, E.

**S-13 Geänderte Auswahl.** Schritte: nach dem Anhängen Stand im Editor ändern, senden. Soll: Hinweis auf geänderte Fassung, „Neu prüfen“ oder Anhang entfernen. Nicht: Versand der alten Fassung. Bezug: 58.2, 58.6. Prüfung: U, E.

**S-14 Getrennte Konten und Identitätswechsel.** Vor: dauerhaftes Leserecht für Agent X, Konto 1. Schritte: Session mit gleichem Agent, Konto 2; Wiederöffnen derselben Session, Instanz, Agent, Konto 1; Agentenwechsel innerhalb einer Session. Soll: Konto 2 und Agentenwechsel verlangen neue Bestätigung; Wiederöffnen mit identischer Bindung behält Freigabe; Dauerrecht nur lesend. Nicht: Übertragung von Konto oder Rechten, Schreibrecht aus Dauerrecht. Bezug: D19, 51.2, 58.6, 59.3. Prüfung: U, E mit Fake-Identitäten; reale Kontoerkennung A.

**S-15 Fehlende Anbieterwerte.** Vor: Anbieter meldet weder Konto noch Modellgrenze. Soll: kein Werkzeugzugriff, Textübergabe angeboten; Kontextanzeige „Unbekannt“, kein Prozent, keine freie Kapazität; keine Sperre anhand einer Schätzung. Nicht: geratene Identität oder Zahl. Bezug: ADR 0029, D40, 52.1, 52.2, 59.3. Prüfung: U, E.

**S-16 Reiter Sessions und Neustart.** Schritte: zwei Chats und einen Entwurf anlegen, im Reiter wechseln, Pfeil zur Hauptansicht, zurück, Neustart. Soll: nur zugehörige Einträge mit Titel, Agent, Arbeitskopie und Rolle; Zeile öffnet die bestehende Session rechts; leere Liste mit Zustandswort. Nicht: doppelte Session, erneute Übermittlung, Entwurfsverlust. Bezug: D48, 58.3. Prüfung: E, L.

**S-17 Unklares Ergebnis.** Schritte: Versand bricht mit unklarem Ausgang ab. Soll: Zustand als Wort, manuelle Entscheidung. Nicht: automatische Wiederholung, zweiter Versionsbeleg. Bezug: 58.6. Prüfung: U.

**S-18 Übernahme und Agentenwechsel nach Neustart.** Schritte: aus Codex-Session Auszüge wählen, Entwurf bearbeiten, einmal abbrechen, dann Stand anlegen; Neustart; mit Claude Code fortsetzen. Soll: Quellchat, Arbeitskopie, vorhandene Entwürfe intakt; Empfänger und Fassung vor Übergabe sichtbar; nur bestätigte Auswahl genau einmal; ohne Werkzeug Textentwurf. Nicht: Gesprächsdetails ohne Auswahl. Bezug: D09, 59.1–59.3. Prüfung: E mit Fake; **nur mit echtem Anbieter** für beide Kernanbieter (A).

## Weg 05 · Rechte

**S-19 Vier Stufen.** Soll: Privat sperrt Kontext, Nachladen, Suche, Export; Nur lesen weist Vorschläge ab; Vorschlagen ändert keinen verbindlichen Inhalt; Bearbeiten behält Bestätigungspflicht; zusätzliche Quelle bleibt schreibgeschützt; andere Stände unverändert. Bezug: D20, D21, 51.1, 51.4. Prüfung: U.

**S-20 Rollenwechsel und getrennter Widerruf.** Schritte: Abschnitt von „Vorschlagen“ auf „Bearbeiten“ und zurück; Sessionfreigabe und Dauerrecht einzeln widerrufen, während Vorschau, Meilenstein und Vergleich offen sind. Soll: Bestätigungshäkchen bleibt; nächste Aktion respektiert neue Rolle; Widerruf greift in Listen, Suche, Meilensteinen, Vergleichen; das jeweils andere Recht bleibt. Nicht: alte Version stellt Rechte wieder her. Bezug: D19, D25, 51.3, 54.2, 54.4, 56.3. Prüfung: U, E.

**S-21 Wechsel des Schreibziels.** Schritte: Session schreibt in Stand A, Nutzer wechselt zu B. Soll: höchstens ein Schreibziel; A nur noch als Quelle lesend; frühere Verwendung von A mit tatsächlicher Fassung belegt; Chatentwurf erhalten. Nicht: Schreiben in A, Beleg ohne Versand. Bezug: D12, D54, 58.7, 58.9. Prüfung: U, E.

## Weg 06 · Änderungen

**S-22 Zwei Fenster.** Schritte: zwei Fenster, gleiche Basis, verschiedene Einträge speichern, Neustart. Soll: beide Einträge mit Urheber, Zeitpunkt, Quellsession. Nicht: stilles Überschreiben. Bezug: D04, D23, 50.1. Prüfung: E (zwei Fenster, isoliertes Profil), L.

**S-23 Konkurrierende Beiträge.** Schritte: gleicher Eintrag widersprüchlich; Löschen gegen Bearbeiten; zwei Agentenvorschläge; dritte Änderung während der Entscheidung. Soll: beide Fassungen gleich gewichtet; „Meine behalten“ rücknehmbar; „Andere übernehmen“ erzeugt Version; „Kombinieren“ editierbar; Abbruch erhält beide; dritte Änderung erzwingt neuen Vergleich; schmal untereinander. Nicht: Vorauswahl, Verlust einer Fassung. Bezug: D43, 50.2, 55.1–55.3. Prüfung: U, E, L.

**S-24 Verzögerte Speicherung.** Schritte: offener Nutzerentwurf, fremde Änderung trifft vor dem verzögerten Speichern ein. Soll: Entwurf bleibt; beim Speichern Zusammenführung oder Konflikt. Nicht: eingehende Änderung überschreibt den Entwurf. Bezug: 50.2. Prüfung: U, E.

**S-25 Wiederholte Vorgänge.** Soll: gleiche Vorgangs-ID mit gleichem Inhalt wirkt einmal, abweichender Inhalt abgewiesen; Fehler nach dem Schreiben führt zum Abgleich. Nicht: doppelte Revision. Bezug: ADR 0028, 50.3. Prüfung: U.

**S-26 Fehler beim Schließen.** Schritte: ungesicherter Text, dann Fenster schließen; getrennt Speicherfehler und Absturz simulieren. Soll: letzte bestätigte Fassung lesbar; Entwurf gesichert oder ausdrücklich verworfen. Nicht: stiller Verlust, halbe Revision. Bezug: 50.4. Prüfung: U (Fehlerinjektion), E.

## Weg 07 · Fassungen

**S-27 Teilweise Wiederherstellung.** Vor: V3 mit Tests, V4 mit anderen Inhalten. Schritte: Meilenstein benennen, Neustart, V3 und V4 vergleichen, nur Tests aus V3 wiederherstellen, danach Gesamtwiederherstellung; gleichzeitig Änderung aus zweitem Fenster. Soll: V5 mit Tests aus V3, sonst V4; Gesamtwiederherstellung ergibt neue Version; Historie und Meilenstein erhalten; Vergleich zeigt Urheber und Zeitpunkt; aktuelle Rechte gelten; parallel geänderte Einträge laufen durch Konfliktprüfung. Nicht: V4 überschrieben, private Inhalte im Vergleich. Bezug: D13, D25, 56.1–56.3. Prüfung: U, E.

## D50, D51, D54

**S-28 D50 Projektwechsel.** Schritte: in A Chat-, Studio- und Terminalentwurf beginnen, zu B wechseln, Zurück und Vorwärts. Soll: B zeigt eigene rechte Ansicht; A-Entwürfe weder sichtbar noch sendebereit; zurück in A Entwürfe intakt; bei geschlossenem Seitenbereich zeigt der Schalter den Entwurf mit zugänglichem Namen. Nicht: Eingabe in B geht an A. Bezug: D50, D53, 53.4, 53.5, 58.8. Prüfung: E, L.

**S-29 D51 Abweichende Arbeitskopie.** Vor: aktuelle Kopie feature/git-panel. Schritte: aus Vorschau main Chat starten und senden. Soll: am Eingabefeld in Seitenbereich und Hauptansicht „Session in main“ und zusätzlich aktuelle Arbeitskopie feature/git-panel. Nicht: Branchwechsel, Ordnerwechsel, Pflichtdialog. Bezug: D51, 75.7, 58.8. Prüfung: E, L; Agent arbeitet wirklich in main: A.

**S-30 D50/D51/D54 kombiniert (Ticket-60-Fall).** Schritte: in A ungesendeten Entwurf mit Anhang vorbereiten, zu B und zurück, Auftrag einer anderen Arbeitskopie prüfen, Anhang entfernen, senden; Vergleichschat sendet mit Anhang; danach Schreibziel wechseln. Soll: Empfänger bleibt Session in A; nach Entfernen „Hier gestartet · Ohne Kontext“, nach Zielwechsel „Früher zugeordnet · Ohne Kontext“; nur Vergleichschat zeigt „Verwendet · V…“ mit tatsächlicher Fassung. Nicht: falscher Empfänger, fiktive Version, Beleg durch Öffnen oder Abbruch. Bezug: D50, D51, D54, 58.9. Prüfung: U, E, L.

**S-31 Wellenziel nach Neustart.** Schritte: zwei Sessions mit zwei Agenten verwenden einen Stand, Neustart, beide setzen fort. Soll: beide Beiträge mit Herkunft; je Session ein Schreibziel; keine zwei Prozesse schreiben in dieselbe Session. Bezug: D01, P0-03, Plan Welle 2. Prüfung: E mit Fake; **nur mit echtem Anbieter** für Codex und Claude Code (A).

## Sperrkriterien

Offener Datenverlust (S-22–S-26), unzulässiger Zugriff (S-12, S-14, S-19, S-20), Doppelauftrag (S-11, S-17, S-18) oder ein unerfüllter Pflichtweg sperrt Welle 3. Fälle mit A ohne autorisierte Anbieterprüfung als „nicht real nachgewiesen“ ausweisen.

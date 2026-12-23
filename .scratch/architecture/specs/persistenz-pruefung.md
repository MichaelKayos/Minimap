# Prüfstand der Profilspeicher

21. Dezember 2026 · [Plan](persistenz.md) · [Inventar und genaue Dateinamen](persistenz-inventar.md)

Die nachfolgenden lokalen Ergebnisse beziehen sich auf die Umsetzung vor dem Abgleich mit 499e3d8a0. Für den integrierten Stand gelten die CI-Ergebnisse des Pull Requests.

## Was gewechselt werden kann

Alle in der Tabelle aufgeführten produktiven Speicher verwenden die bestehenden JSON-Dateien. Die Methoden in AppParts.profile legen die fachlichen Zugriffe fest. Für die App entsteht ein Satz von Speichern pro Profil. Das separate Inbox-Programm erhält über seinen Einstieg den gleichen JSON-Adapter für die Inbox. Die Spezialadapter für Zustelljournal, Schlüssel, Screenshots und Besitz bleiben getrennt.

Die Matrix benennt die Prüffälle je Bestand und die Grenzen der Aussage. Die Nummern entsprechen dem Inventar. „Neustart“ bezeichnet hier auch das erneute Öffnen eines Testprofils im selben Prozess. Das ersetzt keine Prüfung unter Stromausfall. Die unabhängige Abnahme bleibt bei [166](../issues/166-review.md).

| Bestand | Altformat und Lesen | Fehler und konkurrierende Änderungen | Wiederanlauf und offene Grenze |
| --- | --- | --- | --- |
| 147 Einstellungen | Versionslose Datei und Bestandsfixture, ungültige Werte einzeln ersetzen | Nur geänderte Schlüssel speichern, verzögerte Schreibvorgänge ordnen | Sprache und Lesemenü erneut laden. Ausstehende Speicherung wartet im geordneten Abbau bis zum Zeitlimit |
| 148 Umgebungen und Suche | Alte Liste in environments, ungültige Suchtreffer verwerfen | Entfernen und Wiederherstellen, getrennte Ordner und Obergrenzen | Beim Wiederöffnen gelten die gespeicherten Zeitpunkte. Kein Abgleich zwischen Rechnern |
| 149 Fenster, Layouts, Bibliothek, Tabs | Fenster außerhalb des Bildschirms, fehlendes und unlesbares Layout unterscheiden | Spätes Schließen überholter Fenster, veralteter Entwurf, neuere Dateifassung | Fenster und Tab-Auswahl erneut laden. Gastpartitionen bleiben flüchtig |
| 150 Startauswahl, Automatik-IDs, Automationen | Gespeicherte Einmalausnahme bei der nächsten Auswahl ausschließen | Revision der Automation prüfen, unlesbare IDs nicht überschreiben | Ungesicherte IDs beim nächsten Eintrag nachholen. Keine Garantie nach hartem Prozessabbruch vor dem Speichern |
| 151 Anbieter und Ordnerregeln | Defekte Regel sperrt den betroffenen Bereich | Alte Eingabe im zweiten Fenster ablehnen, Einstellungen eines Profils zusammen schreiben | Bei Ausfall der zweiten Datei Meldung storage. Bereits gespeicherte Einstellungen bleiben möglich, die bisherige Regel gilt weiter |
| 152 Paare und Aliasbindungen | Ungültige IDs aussortieren | Bestehende Bindungen nicht übernehmen, parallele Besitzer sperren | Nach Neustart beide IDs auflösen. Bei einem Schreibfehler bleibt die laufende Reservierung bis zum Ende geschützt |
| 153–155 Nativer Verlauf | Fehlend, defekt, neuere Version, Ereignisfolge | Checkpoints nach Fehler, konkurrierende Migration, veränderte Originale | Gesamtdokument erneut lesen, SQLite-Kopie getrennt prüfen. Siehe Freigabestand unten |
| 156 Worktrees und Befehle | Windows-Schreibweise und alte Einträge | Zustimmung nur für die bestätigte Befehlsfolge, Entzug je Ordner | Merkliste und Vorbereitung erneut lesen. Git-Besitz und Index bleiben eigene Zuständigkeiten |
| 157 Board | Lokale Vorgabe, unbekannte Felder und gemeinsame Konfiguration | Optimistischer Versionsvergleich im Repository, kein Überschreiben externer Änderungen | Die gemeinsame Datei hat nach erneutem Lesen Vorrang |
| 158 Workflow-Läufe, Regeln, Trigger, Arbeitsbereiche | Schemata und Eindeutigkeit je Journal prüfen | Kein Auftrag ohne bestätigten Prüfpunkt, keine doppelte Reservierung, Geheimnisprüfung vor Veröffentlichung | Familie nach Neustart, unveränderte Reservierung bei Unterbrechung. Keine Transaktion über alle vier Dateien |
| 159 Autopilot und Laufstand | Ungültige Bestandteile auf Fachvorgaben zurückführen | Änderungen pro Ordner, Fehler beim Schreiben protokollieren | Beobachter lesen Konfiguration und Laufstand neu. Kein eigenständiger Wiederanlauf aus einem gespeicherten Ergebnis |
| 160 Markdown-Entwürfe, Review, Index und Versionen | Dokument und Umgebung bilden den Schlüssel | Entwurf mit erwarteter Revision, lokaler Nachweis nur für passende Version | Offene Löschungen im Index nachholen. Defekte Versionen bleiben als Fehler sichtbar |
| 161 Inbox-Ansichten, Entwürfe, Zurückstellungen, Hintergrundwahl, Vorlagen | Nur geprüfte Werte verwenden | Fenster derselben Umgebung teilen Änderungen. Bei unklarer Entwurfslage keine automatische Archivierung | Ansichten und Erinnerungen neu einlesen. Zustellbelege liegen im getrennten Journal |
| 162 Rollen, Zugriff, Einrichtung, Importsicherung | Dynamischer Bestand je Inbox bzw. Import | Abweichende Fingerabdrücke und ungültige Freigaben sperren. Sicherung vor und nach Schreiben prüfen | Getrennte stdio-Prozesse und erneute Anmeldung. Keine zusätzliche Freigabe aus der Projektdatei |
| 163 Studio, Übergaben, Werkzeug | Ungültige Verweise überspringen, Anzahl begrenzen | Erwartete Zuordnung vor Reparatur prüfen, Auftrags-ID beim Ändern erhalten | Erneute Zustellung und Werkzeugzuordnung. Bilddateien bleiben separat |
| 164 Interviews, Forschung, Evidenz, Entwürfe | Nur fehlende Bestände leer initialisieren | Private Kopie mit ursprünglichem Stand vergleichen, Konflikt oder Fehler melden | Profile und lokale Quellen nach erneutem Öffnen getrennt halten |

## Integration des Zusatzbestands in PR #300

Die gemeinsamen [Profiltests](../../../tests/unit/main/adapters/app-data/profile.test.ts) prüfen Daten mehrerer Erweiterungen und Ordner über zwei Zugänge, Lesen nach Neustart, neue Dateiversionen und die Abweisung ungültiger Schlüssel. Die fachspezifischen Tests prüfen Preisänderungen, die Wiederaufnahme des Kostenbuchs, das Abschalten der Review-Statistik und den atomaren Abschluss einer vorgemerkten Rückgabe. Für den fensterlosen Betrieb bleiben die Sperren aus dem Autopilot-Zweig maßgeblich.

## Integration unter Windows

Der Lauf mit npm run test:e2e:kern hat alle 34 Fälle der Fake-Stufe bestanden. Der Läufer meldete danach beim Aufräumen, dass die App nicht binnen 15 Sekunden endete und hart beendet wurde. Der Lauf enthält keinen Nachweis eines geordneten Endes aller offenen Fenster. Der Test mit verzögerter Bestätigung prüft separat das Warten des Lebenszyklus auf die letzte Änderung. Ein separater Lauf der vier Fälle in anordnung-behalten, beenden-waehrend-sessions-laufen und beendete-session-zurueckholen bestand ohne Zwangsende. Die 15-Sekunden-Überschreitung aus dem Kernlauf ließ sich damit nicht reproduzieren. Die Ausgaben der Projektprüfungen stehen unter [165](../issues/165-abschluss.md#comments).

Der vollständige lokale Prüflauf mit MINIMAP_TEST_WORKERS=1 bestand alle 1.626 Testdateien mit 15.663 bestandenen und 44 übersprungenen Tests. Auch Format, Typen, Lint, Build, Budget und Qualitätsgrenzen bestanden. Der Änderungsvergleich meldete keine neuen Befunde.

Im vollständigen E2E-Lauf bestanden 157 von 162 Fällen der ersten Stufe. Die fünf Fehler bei der Übernahme von Text betreffen die Zwischenablage. Bei separater Ausführung bestanden alle 32 Fälle auf der echten Windows-Plattform mit nachgebauter CLI sowie beide Sprachtests und der englische Fall. Die separaten Stufen ergeben zusammen mit der ersten Stufe 192 bestandene von 197 Fällen. Die fünf leeren Rückgaben traten bei der gezielten Wiederholung erneut auf. Ein Kontrollbuild des Ausgangscommits 30fb9f4c4 wurde erstellt. Der Vergleichslauf blieb wegen der Speicherreserve aus. Die Ursache ist offen. Die beiden offenen Befunde sind [testing/104](../../testing/issues/104-zwischenablage-windows.md) und [testing/105](../../testing/issues/105-e2e-ende-windows.md). Eine produktive SQLite-Freigabe lässt sich aus dieser Prüfung nicht ableiten.

### Ergänzende lokale Proben

- Mit zwei Zugängen zu einem isolierten Dateiprofil und zum Speicherersatz jeweils zwei Ordner merken, pro Ordner unterschiedliche Treffer schreiben und erneut öffnen. Die Ordner blieben getrennt. Ein künstlicher Lesefehler ergab einen E/A-Fehler bzw. die leere Trefferliste. Zurücksetzen der Startauswahl in einem Ordner behielt den zweiten Eintrag. Der Import akzeptierte die geschriebene Auswahl und verweigerte Version 42.
- Mit einem neuen In-Memory-Ziel pro Phase den Ablauf bei locked, checked, backed-up, restored, verified und published abbrechen. Nur nach published war die Marke bereits gesetzt. Nach Wiederholung war die Elternbeziehung jeweils genau einmal vorhanden. Ein weiterer Start meldete current. Die Probe importierte den Migrationsplan direkt aus seinem Modul, damit sie unter Node ohne die Vite-Umgebung des gesamten Session-Einstiegs läuft.
- Mit dem Speicherersatz den Aufruf zwischen Schreiben einer Markdown-Version und Bestätigen des Index beenden. Der nächste Zugriff veröffentlichte die unbestätigte Version nicht. Eine gespeicherte Anbietersperre blieb beim erneuten Öffnen auf ihren Ordner begrenzt. Ein simulierter Ausfall des Autopilot-Speichers meldete storage und ließ den bisherigen Stand erhalten. Doppelte native Session-IDs und ungültige Einträge in allen vier Workflow-Journalen wurden abgewiesen.

## Übernahme des nativen Verlaufs

[Der Vergleichstest](../../../tests/unit/main/app/session-migration.test.ts) öffnet das native JSON erneut, importiert dieselbe Sitzung in ein isoliertes SQLite-Register und vergleicht den geladenen Inhalt, die Aliasauflösung und die Markierung. Die [Registerszenarien](../../../tests/unit/main/adapters/sqlite/conformance.test.ts) prüfen zusätzlich Generationen, Sequenzlücken, Beziehungen, Cache, Rollback und konkurrierende Schreiber mit SQLite und Speicherersatz. Im JSON-Gesamtbestand gibt es keine direkte Entsprechung für diese einzelnen Transaktionen. Die Anwendung verwendet dort weiterhin die bestehenden Checkpoints.

| Plattform | Aussage | Voraussetzung für produktive Aktivierung |
| --- | --- | --- |
| Windows x64 | Prüfprofile unter Node und SQLite-Worker | Paket und Plattformfreigabe gesondert nachweisen |
| macOS Apple silicon | In diesem Lauf ungeprüft | Paket, Sperren, Sicherung und Wiederanlauf auf dem Zielsystem |
| Linux x64 | In diesem Lauf ungeprüft | Dieselben Prüfungen für den experimentellen Betrieb |

Der Import erzeugt pro nativem Eintrag eine Übersicht mit Generation 0, den vollständigen Inhalt als Payload und einen Alias aus Anbieter, Konto und Thread im Bereich legacy-native. Die Ereignisse erhalten eine fortlaufende Sequenz je Session. started-from wird als gerichtete Beziehung übernommen. Ein Beleg aus einer fremden Session gilt nur im nachgewiesenen Speicherbereich. Das JSON-Original bleibt erhalten.

Beim Rückweg aus der Probe bleibt das ursprüngliche JSON maßgeblich. Eine Rücksicherung erstellt immer eine neue Kopie. Eine künftige produktive Aktivierung erfordert einen Rückweg für danach eingegangene Änderungen sowie die dokumentierte Freigabe aus [Speicherung und Betrieb](../../agent-providers/specs/speicherung.md). Das Profilformat dieses Umbaus erfordert keinen Wechsel des Speicherorts.

## Prüfung des integrierten Standes

Der Stand fb8905a6d auf dafd60385 bestand nach der Anpassung der Testaufbauten die Linux- und Windows-Testgruppen, ESLint, Build und PTY. Beim Test „Dem Autopilot antworten“ las der Testprozess die von der Ersatz-CLI gerade überschriebene Datei inbox-autopilot-run.json vor dem Ende des Schreibens. Der Fehler war SyntaxError: Unexpected end of JSON input. Der Wiederholungslauf mit Trace bestand. Die Testattrappe schreibt die neue Fassung jetzt neben die alte und ersetzt sie nach vollständigem Schreiben. Die Prüfung liest weiterhin sofort und prüft unverändert den exakten Text der Antwort. Maßgeblich für den Merge ist der letzte Lauf in [PR #300](https://github.com/MichaelKayos/Minimap/pull/300).

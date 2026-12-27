# Arbeitsprodukte und Design Studio im Agenten-Chat

Entwurf für die Meilensteine 6 und 7. Abgleich vom 12. Dezember 2026 mit [PR 36, Stand bd4ec2a](https://github.com/MichaelKayos/Minimap/pull/36) und [Studio-Ticket 23](https://github.com/MichaelKayos/Minimap/blob/bd4ec2ac85073d5e71d9163e3e44dd2e3c6ef36f/.scratch/design-studio/issues/23-zustellung-im-agenten-chat.md). Der Studio-Zweig plant die Zustellung an Agenten-Sessions ausdrücklich nach PR 34.

## Zuständigkeiten

Nachtrag zum [Studio-Stand cc91f8b](https://github.com/MichaelKayos/Minimap/commit/cc91f8b92bd8d6b9f7e91802229018e78f9e0b6e). Nach Übernahme der neuen Feldanordnung aus PR 37 und Gruppierung der Anbieter in `AppParts.native` ist der lokale Git-Zusammenführungstest konfliktfrei. Die Tests für 380 px prüfen das Chatfeld mit Testdaten. Die vollständige Zustellung aus dem Studio bleibt Aufgabe von Ticket 23.

- Das Studio besitzt Browser, Viewports, Aufnahmen, Anker, Rückmeldungen, Prüftab und Freigabe. Die WebContentsView aus ADR 0020 bleibt die einzige Live-Vorschau. Der Chat lädt weder Projekt-HTML noch Entwicklungsadressen aus einer Antwort.
- Die native Session besitzt den Anbieter-Thread, den geöffneten Arbeitsordner, Entwurf, Auftrag, Freigaben, Unterbrechung und Verlauf. Minimap startet für eine Zustellung keinen zweiten Prozess für dieselbe Session.
- Die Dateivorschau öffnet belegte Ergebnisse im Projekt. Ein anklickbarer Verweis braucht einen geprüften relativen Pfad und die Zuordnung zum richtigen Arbeitsordner. Vom Modell genannte Dateinamen allein reichen nicht. Externe Anhänge bleiben im Verlauf als Namen sichtbar.
- Das Workflow-Board behält Ticket- und Featurebezug. Der Start aus dem Studio verwendet die vorhandene Vorauswahl der Session-Art mit Änderung pro Start (N9).

## Meilenstein 6 · Arbeitsprodukte

1. Auf der bestehenden Markdown-Aktion aufbauen. Eine neu geschriebene Datei erst nach bestätigtem Schreibvorgang als Ergebnis anzeigen. Bei Namenskonflikt bleibt die vorherige Datei erhalten. Eine Überarbeitung vergleicht die gelesene Version vor dem Speichern erneut.
2. Ergebnisse eines Werkzeuglaufs über Session, Lauf und Ereignisfolge zuordnen. In den App-Daten genügen der relative Eintrag, die geprüfte Fassung, die Herkunft und bei Bedarf ein Ziel im Dokument. Bei einem geänderten Stand die aktuelle Fassung deutlich kennzeichnen. Externe Worktrees nie durch gleichnamige Einträge im Hauptordner ersetzen.
3. Für Tabellen die vorhandene lokale Extraktion um eine Blatt- und Bereichsauswahl ergänzen. Zelladressen beibehalten, nicht berechnete Formeln und ausgeblendete Bereiche vor dem Senden erklären. PDF-Seitenauswahl und Folien folgen jeweils erst mit begrenzter lokaler Extraktion und Vorschau. Originaldateien werden dadurch nicht ohne erneute Auswahl gesendet.
4. Eine Datei aus einem bestätigten Schreibvorgang über die bestehende Vorschau öffnen. Ein HTML-Prototyp wird nach ausdrücklicher Auswahl als Studio-Quelle registriert. Keine automatische Navigation zu einer vom Modell gelieferten URL.

## Meilenstein 7 · Eine Rückmeldung bis zur Prüfung verfolgen

1. Die rechte Seitenleiste folgt der Session des aktiven Prototyp-Tabs über `studio-sidebar` und `right-sidebar`. Bei 1280 px stehen etwa 600 px Seite, 300 px Rückmeldungen und 380 px Chat nebeneinander. Bei 1030 px wechseln Chat und Rückmeldungen in derselben Leiste. Beim Tabwechsel Entwurf und ausstehende Entscheidung anhand der Session-ID erhalten. Das Umschalten sendet nichts.
2. Die Auswahl erzeugt bis zu zehn nummerierte, einzeln entfernbare Bezüge. Die Anweisung bleibt bearbeitbar. Die Auswahl bleibt an Prototyp, Rückmeldungs-IDs und Fassungen gebunden. Die Zustellung verwendet `handoffText` und `handoffPath` aus dem Studio. Aufnahmen liegen in den App-Daten und werden über die Studio-Auftragsdatei referenziert. Sie werden weder reguläre Bildanhänge noch angeheftete Chat-Bezüge.
3. Vor dem Anlegen des Auftrags Session, Ordner, aktuelle Versionen, Empfänger und Profil prüfen. N12 verlangt ausdrücklich **Mit Freigabe**. Weder **Nur lesen** noch pauschaler Arbeitsordnerzugriff erfüllt diese Bedingung. Bei fehlender Unterstützung bleibt Senden aus, mit Erklärung und Wahl einer geeigneten Session. Es gibt keine automatische Rechteänderung und keine vorweggenommene Dateifreigabe.
4. `createHandoffQueue` behält die einzige Studio-Warteschlange im Hauptprozess. Je Session höchstens ein wartender Studio-Auftrag. Bei laufender Session oder offener Rückfrage zeigt die Leiste „Wartet“ und „Zurückhalten“. Nach Neustart bleibt er zurückgehalten. Die normale Chat-Warteschlange im Renderer sendet ausschließlich Leseaufträge und darf diesen Auftrag nie duplizieren.
5. Die Zustellung nach Session-Art trennen. Im Terminal bleibt der bisherige Weg. Im Agenten-Chat über dieselbe Hauptprozess-Funktion wie `native.start` senden. Eine stabile Anforderungs-ID im lokalen Journal verhindert doppelte Übergaben. Die Datei enthält keine Konto-, Lauf- oder Session-ID. Ein gefülltes Eingabefeld, ein gespeicherter Auftrag oder ein freier Status sind keine Zustellbestätigung.
6. Erst das zum Auftrag passende `started`-Ereignis liefert die Lauf-ID für `HandoffRecord.run` und rechtfertigt „Zugestellt“. Wird der Ausgang vor Annahme unklar, den Journalzustand um „Unklar“ ergänzen. `outcome: unknown` betrifft dagegen einen schon angenommenen Lauf. Keine automatische Wiederholung. Für nicht fortsetzbare Threads „Neue Session …“ anbieten.
7. Ergebnisse gelangen über `report_result` oder den bestehenden Abschnitt „Ergebnis“ in die Studio-Prüfung. Das Studio entscheidet über die Zuordnung zur Rückmeldung und findet den Anker erneut. Ein abgeschlossener Chatlauf allein setzt keine Rückmeldung auf „Zur Prüfung“ oder „Freigegeben“.

## Prüfplan für die Zusammenführung

- Ein echtes Seitenleistenfeld mit 380 px Breite bei beiden Fenstergrößen überprüfen. Lange Pfade, Tastaturfokus, Rückfrage, Freigabe, Zurückhalten und Suche testen. Bereits in PR 34 kann die isolierte Chat-Oberfläche mit dieser Breite laufen.
- Dieselbe Rückmeldung aus zwei Fenstern auswählen. Nur ein bestätigter Lauf darf im Journal stehen. Zwischen Auswahl und Zustellung die Session, das Profil und den Arbeitsordner wechseln. Der Entwurf darf keinen anderen Empfänger erreichen.
- Einen abgelehnten und einen unterbrochenen Lauf sowie einen verlorenen Empfangsnachweis prüfen. Alte Entscheidungen und wartende Aufträge nach Neustart nicht erneut absenden.
- Den Dateirückweg mit unverändertem, geändertem und entferntem Anker prüfen. Die Freigabe bleibt eine bewusste Handlung im Prüftab.
- Bei der Zusammenführung besonders `compose.ts`, `host-parts.ts`, `routes/all.ts`, `ports/app-data.ts`, `stores/new-session.ts`, `shared/commands.ts`, Vertrags- und Sprachkatalogindizes sowie `compose-fakes.ts` gemeinsam prüfen.

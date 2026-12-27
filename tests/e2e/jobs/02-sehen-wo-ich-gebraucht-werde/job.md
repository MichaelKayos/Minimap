# Job 02: Sehen, wo ich gebraucht werde

> Wenn mehrere Sessions laufen, will ich auf einen Blick sehen, welche mich braucht, damit ich dort weitermache.

`describe` je Use Case: `Sehen, wo ich gebraucht werde › <Use Case>`. Bestand und Herkunft der Fälle: testing/44, `## Comments`.

## Ausgangslage

Aus Nordlicht (`seedFixtures`): die Startseite mit Nordlicht unter „Zuletzt geöffnet“; in Nordlicht die wartende Session „Navigation abstimmen“ (`…0001`, im Terminal, *braucht dich*), die laufende „Dateiliste überarbeiten“ (`…0002`), die beendete „Startseite entwerfen“ (`…0003`, mit Markdown und Code im Verlauf) und die archivierte „Erstes Konzept skizzieren“.

`ausgangslage.mjs` legt je Journey an, was sie braucht, und `afterEach` stellt es zurück:

- **Sessions im Hintergrund:** Einträge in `agents.json` (`run`); `afterEach` schreibt `agents.json` der Vorlage zurück (aus `seedFixtures`, nicht von der Platte).
- **Transkripte** der wartenden und der beendeten Session (neue Zeilen, Zeitstempel): `beforeAll` liest Inhalt und Zeitstempel, `afterEach` schreibt beide zurück. Dazu die gestartete Session „Baumkind“ und der Ordner `subagents` der beendeten: `afterEach` löscht sie.
- **Feature „Baum“ mit Ticket 01** unter `.scratch/baum` (Use Case 3): `afterEach` löscht es.
- **Bereich im Ribbon und Anzeige des Session-Baums:** Beide bleiben je Ordner im Profil; `afterEach` stellt „Dateien“ und „Gruppiert“ wieder ein (in der App und in `settings.json`).

## 1. Im Raster sehen, welche Session mich braucht

Datei: `raster-ueberblicken.e2e.mjs`

- **Auslöser:** Auf der Startseite die Karte „Nordlicht“ anklicken.
- **Ergebnis:** Die Umgebung steht im eigenen Fenster; oben die Zahl je Status, die wartende Session vorn, Beendete hinter „Beendet (n)“. Geöffnet zeigt die wartende Session ihre Frage.
- **Grenzen:** Fenster (Startseite → Umgebung), Hauptprozess und IPC mit `agents.json` und den Transkripten.

### Journey: Die wartende Session steht vorn im Raster und zeigt geöffnet ihre Frage

1. Startseite → „1 Ordner braucht dich“ (README-Bild `startseite`).
2. Karte Nordlicht → „3 Sessions“.
3. Karte anklicken, Ribbon „Dateien“ → nur das Fenster Nordlicht, die Startseite ist zu.
4. Über dem Raster → „1 braucht dich“, „1 läuft“, nichts Beendetes.
5. Kacheln → die wartende vorn, dann die laufende, die beendete fehlt (README-Bild `session-raster`).
6. → „Beendet (1)“ bedienbar.
7. Wartende Kachel öffnen → ihre Frage „Sollen angeheftete Projekte zuerst erscheinen?“ im Verlauf.

### Journey (Abzweig): Ein Zähler filtert das Raster per Tastatur, die ausgeblendete Kachel behält ihr Terminal

Grenzen dazu: Tastatur am Knopf (Enter, Leertaste), Terminal einer Kachel (xterm) über das Ausblenden hinweg.

1. „Startseite entwerfen“ läuft im Hintergrund, Umgebung Nordlicht öffnen → ihre Kachel zeigt das Terminal.
2. Über dem Raster → „1 braucht dich“, „1 frei“, drei Kacheln.
3. Fokus auf „braucht dich“, Enter → der Zähler ist gedrückt, nur die wartende Kachel ist zu sehen.
4. Leertaste → der Filter ist aufgehoben, alle drei Kacheln.
5. → Die Kachel „Startseite entwerfen“ zeigt dasselbe Terminal wie vor dem Filter (Markierung am Element).

## 2. Subagents einer Session verfolgen

Datei: `subagents-verfolgen.e2e.mjs`

- **Auslöser:** Eine Session startet Subagents oder beendet sie (Dateien von außen: `subagents/agent-*.meta.json`, Transkript).
- **Ergebnis:** Die Kachel nennt live Zahl und laufende, Namen im Tooltip; die Fußzeile im Vollbild nennt die Zahl. Das Terminal behält Element und Größe.
- **Grenzen:** Dateiwächter des Hauptprozesses, IPC, Layout im Fenster.

### Journey: Kachel und Fußzeile nennen die Subagents live, das Terminal bleibt, wie es war

1. Beendete Session im Hintergrund, Umgebung öffnen → ihre Kachel zeigt das Terminal.
2. Zwei Subagents anlegen → Kachel „2 Subagents · 1 läuft“.
3. Tooltip der Zeile → „Explore · Dateien suchen · läuft“, „Prüfen · fertig“.
4. Transkript meldet den laufenden als beendet → „2 Subagents · fertig“.
5. Dreißig weitere → „32 Subagents · 1 läuft“, das Terminal ist dasselbe Element in derselben Größe, die Fußzeile bleibt in der Kachel.
6. Kachel öffnen → Fußzeile unter dem Terminal „32 Subagents“, das Terminal hat dieselben Spalten und Zeilen wie in der Kachel.
7. Vollbild → keine Zeile zwischen Kopfzeile und Terminal, das Terminal passt in sein Feld.
8. Ordner `subagents` löschen → die Fußzeile nennt keine Subagents mehr.

## 3. Über den Session-Baum zur Session springen

Datei: `ueber-den-session-baum.e2e.mjs`

- **Auslöser:** Gehe zu › Sessions (Strg+Umschalt+S) oder Ribbon „Sessions“, dann Klick auf eine Zeile.
- **Ergebnis:** Die Session öffnet sich im Vollbild und ist im Baum markiert; Ticketzeilen im Baum und Features im Feature Backlog nennen, wo eine Session dich braucht.
- **Grenzen:** Menü der App (Hauptprozess), Fokus, Dateisystem (`agents.json`, `.scratch`, Transkript der startenden Session).

### Journey: Die Session aus dem Baum öffnet sich im Vollbild und ist dort markiert

1. Umgebung öffnen, Ribbon „Dateien“ → `README.md` im Explorer.
2. Gehe zu › Sessions → Bereich „Sessions“, der Fokus im Session-Baum.
3. Pfeil nach unten → der Fokus auf der nächsten Zeile.
4. → die beendete Session zugeklappt unter „1 beendete Session“.
5. „1 beendete Session“ aufklappen → die beendete auf Ebene 3.
6. Die beendete läuft im Hintergrund (`agents.json`) → sie steht auf Ebene 2, nicht mehr unter „beendet“.
7. Zeile anklicken → das Terminal der Session im Vollbild.
8. → die Zeile ist markiert (`aria-current`).
9. Gehe zu › Explorer → der Fokus im Explorer.

### Journey (Abzweig, Dateiwächter `.scratch`): Ein Ticket mit wartender Session sagt im Baum und im Feature Backlog, dass es dich braucht

Seit dem Ribbon (app-rahmen/65) gibt es die Einträge „Alle Sessions“ und „Feature Backlog“ über dem Baum nicht mehr; der Bereich „Feature Backlog“ zählt nur Features, das Feature selbst nennt, was dich braucht.

1. Umgebung öffnen, Ribbon „Sessions“ → die Seite Sessions, der Bereich ist gewählt.
2. Ticket 01 von Feature „Baum“ nennt die wartende Session → Überschrift „Baum › 01 Ansicht prüfen“ auf Ebene 1.
3. → die Überschrift nennt „1 braucht dich“.
4. Ribbon „Feature Backlog“ → die Seite der Features mit „Baum“, der Bereich ist gewählt.
5. → das Feature „Baum“ nennt „1 braucht dich“.
6. Ribbon „Sessions“ → wieder die Seite Sessions.
7. Ticket löschen → die Überschrift verschwindet.

### Journey (Abzweig, Transkript der startenden Session): Eine mit „claude --bg“ gestartete Session steht eingerückt unter der startenden

1. Umgebung öffnen, Ribbon „Sessions“ → die wartende Session im Baum.
2. Die wartende startet „Baumkind“ (`claude --bg` und Antwort in ihrem Transkript) → „Baumkind“ im Baum.
3. → „Baumkind“ direkt unter der wartenden, eine Ebene tiefer.
4. Die wartende zuklappen (Pfeil nach links) → „Baumkind“ verschwindet.
5. Aufklappen (Pfeil nach rechts) → „Baumkind“ ist zurück.

## 4. Nachlesen, was eine beendete Session getan hat

Datei: `beendete-nachlesen.e2e.mjs`

- **Auslöser:** „Beendet (n)“ oder „Archiv (n)“, dann einen Eintrag.
- **Ergebnis:** Die Leseansicht zeigt den Verlauf als Markdown mit Code; Code lässt sich kopieren, ein Link geht an den Browser.
- **Grenzen:** Transkript auf der Platte, Zwischenablage des Systems, Browser des Systems (ersetzt), Web-Worker der Darstellung und Layout.

### Journey: Der Verlauf der beendeten Session steht als Markdown da, ihr Link geht an den Browser

1. Umgebung öffnen, Ribbon „Dateien“ → „Beendet (1)“.
2. „Beendet (1)“ → der Eintrag nennt die letzte Nachricht.
3. Eintrag öffnen → Leseansicht mit dem Verlauf.
4. → Überschrift „Plan für die Startseite“ aus Markdown.
5. → Code-Blöcke mit Syntaxfarben und Zeilennummern, je Block ab 1 (README-Bild `leseansicht`).
6. Code kopieren → in der Zwischenablage nur der Code.
7. Link „Doku“ → die Adresse geht an den Browser, die Ansicht bleibt.
8. Raster, „Archiv (1)“, Eintrag → die archivierte Session zum Lesen.

### Journey (Abzweig, Web-Worker und Layout): Wer weiter oben liest, behält seine Stelle, während darüber Markdown erscheint

1. Zwanzig Antworten mit Markdown im Transkript, Umgebung öffnen, Antworten des Workers anhalten → „Beendet (1)“.
2. Eintrag öffnen → zwanzig Antworten als Klartext.
3. Erste Antwort des Workers → die neuesten fünf als Markdown.
4. Hochrollen zur ältesten dargestellten → die Ansicht folgt nicht dem Ende.
5. Rest freigeben → alles als Markdown, die Stelle bleibt (unter 2 px).

## 5. Beendete Session fortsetzen

Datei: `beendete-fortsetzen.e2e.mjs`

- **Auslöser:** „Fortsetzen“ in „Beendet“.
- **Ergebnis:** Scheitert es, nennt die Meldung den Grund von Claude Code; läuft die Session, verschwindet sie aus „Beendet“ und steht im Raster.
- **Grenzen:** Start von `claude --bg --resume` (Ersatz für Claude Code), IPC mit der Art des Fehlers, `agents.json`.

### Journey: Fortsetzen nennt den Grund von Claude Code; läuft die Session, steht sie wieder im Raster

1. Umgebung öffnen, „Beendet (1)“ → die beendete Session.
2. „Fortsetzen“ → ohne Rückfrage, obwohl die Vorlage laufende Sessions im Ordner hat (ADR 0024): Meldung der Art `workspace-trust`.
3. → „Claude Code verlangt eine Bestätigung für diesen Ordner.“, nicht „Das hat nicht geklappt“.
4. Die Session läuft im Hintergrund → „Keine beendeten Sessions.“
5. Zurück → ihre Kachel im Raster.
6. → „Beendet (0)“ gesperrt.

## 6. Sessions filtern

Datei: `sessions-filtern.e2e.mjs`. Übernommen aus 22f, 22h und 22i (testing/58). Zahlen, Wörter, Ordnung und die Tasten des Menüs im Einzelnen prüfen `SessionFilterMenu.test.ts`, `SessionOverview.filters.test.ts` und `session-flat-list.node.test.ts`; die Maße bei 16 und 252 px die Eigenschaft `eigenschaften/seitenleiste-buendig.e2e.mjs`.

- **Auslöser:** „Filtern“ in der Kopfzeile von Sessions (Tastatur oder Klick), ein Zähler auf der Seite Sessions, „Anzeige“ im selben Menü.
- **Ergebnis:** Seitenleiste und Seite Sessions zeigen nur, was zum Status passt, mit „Filter aktiv: …“ an beiden Stellen; Seite und Menü heben den Filter auf. „Ohne Gruppierung“ steht die Liste flach, auch nach einem Neustart.
- **Grenzen:** Fokus und Tastatur im Fenster, Seitenleiste und Hauptbereich über denselben Filter; `settings.json` und Neustart.

### Journey: Der Filter der Seitenleiste zeigt auf der Seite Sessions nur, was dich braucht; Seite und Menü heben ihn auf

1. Umgebung öffnen, Ribbon „Sessions“ → wartende und laufende Kachel, kein Chip.
2. Fokus auf „Filtern“, Pfeil nach unten → das Menü ist offen, der Fokus auf „braucht dich“.
3. Leertaste → „braucht dich“ angehakt, das Menü bleibt offen.
4. Escape → das Menü schließt, der Fokus auf „Filtern, Filter aktiv“, der Chip „Filter aktiv: braucht dich“.
5. → auf der Seite nur die wartende Kachel, der Zähler „braucht dich“ gedrückt, darüber „Filter aktiv: braucht dich“.
6. „Filter löschen“ auf der Seite → Zeile und Chip weg, beide Kacheln, der Fokus auf der Überschrift „Sessions“.
7. Zähler „braucht dich“ → der Chip in der Seitenleiste.
8. „Filtern“ öffnen → „braucht dich“ angehakt.
9. Ende, Enter auf „Filter löschen“ → kein Chip, der Zähler nicht gedrückt, beide Kacheln.

### Journey (Abzweig, `settings.json` und Neustart): Ohne Gruppierung stehen die Sessions flach, auch nach einem Neustart

1. Ticket 01 von Feature „Baum“ an der laufenden Session, Umgebung öffnen, Gehe zu › Sessions → die Ticketzeile auf Ebene 1.
2. „Filtern“ › „Ohne Gruppierung“ → keine Ticketzeile, kein Chip (die Anzeige ist kein Filter).
3. → die wartende auf Ebene 1, die laufende nennt „Baum › 01“ in ihrem Namen.
4. → `settings.json` merkt „flat“ für den Ordner.
5. Minimap neu starten, Umgebung öffnen, Gehe zu › Sessions → weiter flach.
6. „Filtern“ › „Gruppiert“ → die Ticketzeile ist zurück, `settings.json` merkt „grouped“.

## 7. Offene Entscheidungen finden

Datei: `entscheidungen-finden.e2e.mjs` (agent-driven-interactions/07). Abschnitte, Filter, Zähler und Fokus im Einzelnen prüfen `decision-list.node.test.ts`, `DecisionsList.test.ts` und `use-decision-entry.test.ts`. Die Fragen legt `seedDecisions` in `interactions.json` im Profil an; `afterAll` löscht die Datei und startet die App neu, weil der Speicher gelesene Fragen bis zum Ende der App hält.

- **Auslöser:** „Gehe zu → Nächste Entscheidung“, Suche und „Komponenten“ auf der Seite „Entscheidungen“, der Sessionname an einem Eintrag.
- **Ergebnis:** Über dem Raster zählen nur wartende Entscheidungen. Die Seite zeigt eine Liste mit den Abschnitten „Offen“, „Lernen und prüfen“ und „Informationen“; gleiche Fragen zweier Sessions unterscheiden sich am Sessionnamen, der zur Session führt. Nach „Komponenten“ und zurück bleibt dieselbe Frage gewählt.
- **Grenzen:** `interactions.json` im Profil über Hauptprozess und IPC, Menü des Hauptprozesses, Fenster.

### Journey: Die nächste Entscheidung öffnet sich per „Gehe zu“; die Liste trennt gleiche Fragen nach Session

1. Nordlicht öffnen → über dem Raster „Entscheidungen · 2 offen“ (Quiz und Information zählen nicht).
2. „Gehe zu → Nächste Entscheidung“ → Seite „Entscheidungen“, eine Frage gewählt.
3. → zweimal „Navigation vergleichen“ unter „Offen“, je mit ihrer Session; Quiz unter „Lernen und prüfen“, die Information unter „Informationen“.
4. Suche nach der laufenden Session → nur ihre Entscheidung und ihr Quiz.
5. Suche ohne Treffer → „Keine Treffer“; „Filter löschen“ bringt alle zurück.
6. „Komponenten“ → ihre Überschrift hat den Fokus; „Zu den Entscheidungen“ → dieselbe Frage gewählt.
7. Sessionname der wartenden Session → die Session öffnet sich.

## 8. Ein Quiz lernen und prüfen

Datei: `quiz-ueben.e2e.mjs` (agent-driven-interactions/28). Wertung, Freigabe und Pflichtfehler im Einzelnen prüfen `quiz-run.test.ts`, `quiz-runs.test.ts` und `QuizBlock.test.ts`. Das Quiz legt `seedQuiz` als veröffentlichten Kurztyp `quiz` der wartenden Session in `interactions.json` an; `afterAll` löscht die Datei und startet die App neu.

- **Auslöser:** Auf der Seite „Entscheidungen“ das Quiz unter „Lernen und prüfen“ wählen, Modus wählen, „Quiz starten“.
- **Ergebnis:** Im Lernmodus stehen Hinweis, Lösung, Erklärung und Beleg erst nach „Hinweis anzeigen“ und „Antwort prüfen“; im Selbsttest erst nach der Abgabe. Eine fehlende Antwort steht als Fehler an ihrer Aufgabe. „Fehler wiederholen“ ist ein eigener Versuch mit eigenem Nenner, der erste bleibt. Die Versuche stehen in der Ansicht der Frage im Profil und überstehen den Neustart.
- **Grenzen:** `interactions.json` im Profil über Hauptprozess und IPC, Fenster, Neustart der App.

### Journey: Lernen zeigt Hinweis und Lösung nach der Aktion, der Selbsttest erst nach der Abgabe; die Wiederholung bleibt neben dem ersten Versuch

1. Quiz unter „Lernen und prüfen“ wählen → „2 Aufgaben“, „Bestanden ab 50 %“, „Quiz starten“.
2. Lernen, „Quiz starten“ → „Lernen · 1 von 2“, kein Hinweis.
3. „Antwort prüfen“ ohne Antwort → „Antwort fehlt“ an der Aufgabe, keine Lösung.
4. „Hinweis anzeigen“ → der Hinweis, noch keine Erklärung.
5. Falsche Antwort prüfen → „Falsch“ mit Lösung, Erklärung und Beleg.
6. „Weiter“, „1“ prüfen, „Auswertung“ → „1 von 2 Punkten“, „Bestanden“.
7. „Fehler wiederholen“ → „Lernen · Wiederholung · 1 von 1“; richtig beantwortet → „1 von 1 Punkt“.
8. Versuche → der erste unverändert neben seiner Wiederholung.
9. „Neuer Versuch“ im Selbsttest → kein Hinweis, keine Rückmeldung; „Weiter“ und „Zurück“ behalten die Antwort.
10. Übersicht ohne zweite Antwort, „Abgeben“ → „Antwort fehlt“ an der Aufgabe; „Ändern“ führt hin.
11. „1“, „Zur Übersicht“, „Abgeben“ → „1 von 2 Punkten“, jetzt mit Lösung.
12. Im Profil drei Versuche; nach dem Neustart steht die Auswertung mit „Versuche (3)“.

## 9. Eine Fragerunde abschließen und übernehmen

Datei: `fragerunde-uebernehmen.e2e.mjs` (agent-driven-interactions/16). Der Test spielt den Agenten über `interactions.json` im Profil: `seedGrilling` legt eine Fragerunde (Kurztyp `grilling`) der wartenden Session an, der Test liest die Antwort dort und legt danach die zweite Runde an; dazwischen startet die App neu, weil der Speicher die Datei beim Start liest. Den Weg über den echten MCP-Prozess prüft `grilling-agent.test.ts`, Diff, Konflikt und Dopplung im Einzelnen `document-adoption.test.ts`. Die Spezifikation `.scratch/release/spec.md` in Nordlicht legt `seedReleaseSpec` an, `afterEach` nimmt sie weg; `afterAll` löscht `interactions.json` und startet die App neu.

- **Auslöser:** Auf der Seite „Entscheidungen“ eine Fragerunde wählen, beantworten, „Senden“; nach dem Senden „Übernahme prüfen“ und „Übernehmen“.
- **Ergebnis:** Folgefragen erscheinen lokal ohne Übermittlung; die Zusammenfassung trennt Annahmen, Abweichungen und offene Punkte und nennt nur den aktiven Zweig. Jede Runde übermittelt genau einmal und nur aktive Antworten. Die Übernahme zeigt den Diff der Spezifikation; Abbrechen und eine zwischenzeitlich geänderte Datei schreiben nichts, Bestätigen schreibt einen Abschnitt, Wiederholen keinen zweiten.
- **Grenzen:** `interactions.json` im Profil über Hauptprozess und IPC, die Datei `.scratch/release/spec.md` in Nordlicht, Fenster, Neustart der App.

### Journey: Zwei Runden vom Agenten bis zur Zusammenfassung; jede Runde übermittelt einmal und nur aktive Antworten

1. Der Agent stellt Runde 1 → die erste Frage ohne Vorauswahl.
2. „Pilotteam“, „Weiter“, „Wöchentliches Review“ → Zusammenfassung mit „Annahmen · 1“ und der Abweichung samt Empfehlung.
3. „Senden“ → im Profil genau eine Antwort mit beiden Schritten.
4. Der Agent bestätigt Runde 1 und stellt Runde 2 → ihre erste Frage.
5. „In Stufen“ → die Folgefrage erscheint lokal; „Zwei Wochen“ mit Kommentar.
6. „Ändern“, „Auf einmal“ → statt der Stufendauer der Starttag; „Montag“.
7. Zusammenfassung → nur der aktive Zweig, ohne Stufendauer und Kommentar; im Profil noch kein Ereignis.
8. „Senden“ → genau eine Übermittlung ohne den inaktiven Zweig; danach Zusammenfassung und „Übernahme prüfen“.

### Journey: Die Übernahme zeigt den Diff; Abbrechen und eine geänderte Datei schreiben nichts, Wiederholen dupliziert nicht

1. Beantwortete Runde wählen → Ziel `.scratch/release/spec.md`.
2. „Übernahme prüfen“ → der Diff mit dem neuen Abschnitt, die Datei unverändert.
3. „Abbrechen“ → nichts geschrieben.
4. Datei ändert sich nach der Vorschau, „Übernehmen“ → „Datei geändert, Vorschau neu berechnet“, der neue Stand im Diff, nichts geschrieben.
5. „Übernehmen“ → „Übernommen“, ein Abschnitt unter dem geänderten Text.
6. Erneut öffnen, „Übernahme prüfen“ → „Bereits übernommen“, kein zweiter Abschnitt.

## 10. Eine eigene Komponente beantworten

Datei: `eigene-komponente-beantworten.e2e.mjs` (agent-driven-interactions/60). In der ersten Journey ist der Agent nachgebaut (`tests/fakes/mcp-agent.ts`, docs/electron-testing.md „Agent mit MCP-Werkzeugen“): `interaction-settings.json` im Profil schaltet die Interaktionen für Nordlicht ein, eine Terminal-Session mit Claude bekommt dann im Server `minimap` (`--mcp-config`, Q96, ADR 0047) auch die Interaktionsseiten, und der Agent ruft `interactions_define-component`, `interactions_create` und `interactions_responses`. Die zweite Journey spielt den Agenten über die App-Daten im Profil: `seedComponents` legt in `interaction-components.json` an, was `interactions_define-component` speicherte, `componentUse` die Verwendung mit `interactions_create` in `interactions.json`, wie der Speicher sie nach der Auflösung hinter dem Katalog hält. Auflösung, Feldprüfung und Versionen im Einzelnen prüfen `component.test.ts`, `component-use.test.ts` und `quick-component.test.ts`, den Baustein und den Katalog `ComponentBlock.test.ts`. `afterEach` beendet den Agenten und löscht `interaction-settings.json` und beide Dateien, `afterAll` startet die App neu.

- **Auslöser:** Im Katalog „Komponenten“ die eigene Komponente aufklappen; auf der Seite „Entscheidungen“ ihre Frage wählen, Felder ausfüllen, „Senden“; oder abbrechen und nach dem Neustart wieder öffnen.
- **Ergebnis:** Der Katalog nennt die Definition mit „Eigene · Version 1“ und ihren Feldern. Die Frage zeigt Titel und Version und die Felder ohne Vorauswahl; ein Text, der keine Zahl ist, heißt „Keine Zahl“ und sperrt das Senden, „0“ bleibt 0. Gesendet wird genau einmal, mit ID, Version und nur den Werten der Definition. Abgebrochene Werte stehen nach dem Neustart wieder da, gesendet ist nichts.
- **Grenzen:** Start über `claude --bg` mit `--mcp-config` (nachgebaut), MCP-Prozess `minimap` über stdio und die lokale Tür, `interaction-components.json` und `interactions.json` im Profil über Hauptprozess und IPC, Fenster, Neustart der App.

### Journey: Die Definition des Agenten steht im Katalog und als Frage; gesendet wird genau einmal, was sie erlaubt

1. Interaktionen für Nordlicht an, „Mit Optionen“, Session-Art „Terminal“, „Starten“ → der Agent hat `minimap` mit den Interaktionsseiten.
2. Der Agent ruft `interactions_define-component` für „Release-Check“ und `interactions_create` damit → der Kopf der neuen Session zeigt „Entscheidung Offen“; unter „Entscheidungen · 1 offen“ im Katalog „Eigene · Version 1“ mit fünf Feldern.
3. Die Frage wählen → Kopf „Release-Check · Version 1“, keine Vorauswahl, „Senden“ gesperrt.
4. „Noch warten“, Grund, „viel“ als Mehrkosten → „Keine Zahl“, „Senden“ gesperrt.
5. „0“ als Mehrkosten → das Wort verschwindet, „Senden“ frei; im Profil noch kein Ereignis.
6. „Senden“ → im Profil genau eine Antwort mit ID, Version und `decision`, `reason`, `cost: 0`.
7. Der Agent liest die Antwort mit `interactions_responses` und bestätigt sie → „Zugestellt“, kein zweites Ereignis.

### Journey: Abgebrochen und nach dem Neustart wieder aufgenommen: die Werte stehen noch, gesendet ist nichts

1. Der Agent fragt mit „Release-Check“ → die Frage ohne Vorauswahl.
2. „Pilotgruppe erweitern“ und „12,5“, dann abbrechen → die Auswahl steht im Profil, kein Ereignis.
3. Neustart, die Frage wieder öffnen → Werte wie vorher, „Senden“ gesperrt, nichts gesendet, die Frage offen.

## 11. Eine Entscheidung exportieren

Datei: `entscheidung-exportieren.e2e.mjs` (agent-driven-interactions/24, Gesamtreview I19). Die Journey legt die Frage als Kurztyp `choice` der wartenden Session in `interactions.json` an. Der Speicherdialog des Systems ist im Hauptprozess ersetzt (`host.mockDialog('chooseSaveFile')`), geschrieben wird über den echten Adapter in Dateien im Profil. Nur HTML und JSON; Inhalt, Auswahl und Darstellung im Einzelnen prüfen `document.test.ts`, `html.test.ts`, `export.test.ts`, `export-limits.test.ts` und `InteractionExport.test.ts`. `afterEach` löscht `interactions.json` und die Ziele, `afterAll` startet die App neu.

- **Auslöser:** Auf der Seite „Entscheidungen“ die Frage wählen, „Exportieren“, Format, „Exportieren“, im Speicherdialog abbrechen oder ein Ziel wählen.
- **Ergebnis:** Abbrechen heißt „Abgebrochen“ und lässt eine bestehende Datei unverändert. Ein gewähltes Ziel heißt „Exportiert“ und enthält den Exportstand der Frage ohne Session; ein Name ohne Endung bekommt die des Formats.
- **Grenzen:** `interactions.json` im Profil, Speicherdialog des Hauptprozesses, Dateisystem.

### Journey: Abbrechen lässt die bestehende Datei unverändert, Exportieren schreibt den Stand der Frage

1. Der Agent fragt „Wer soll zuerst testen?“ → auf der Seite „Entscheidungen“ die Frage mit „Exportieren“.
2. „Exportieren“ → der Dialog nennt die Formate und „Statische Ansicht“.
3. JSON, „Exportieren“, im Speicherdialog abbrechen → „Abgebrochen“, die bestehende Datei ist unverändert.
4. JSON, „Exportieren“, die bestehende Datei wählen → „Exportiert“, die Datei ist der Exportstand der Frage.
5. HTML, „Exportieren“, einen Namen ohne Endung wählen → „Exportiert“, die Datei mit „.html“ trägt den Stand.

## 12. Eine markierte Frage beantworten

Datei: `markierte-frage-beantworten.e2e.mjs` (agent-driven-interactions/18, Fund aus 05). Die Journey legt die Frage als Kurztyp `choice` der wartenden Session mit drei Markierungen (Ereignisse `feedback`) in `interactions.json` an. Im niedrigen Fenster der E2E passen Rahmen und Rückmeldung nur übereinander, wenn die Rückmeldung nachgibt. Markieren, Liste und Leiste im Einzelnen prüfen `InteractionFeedback.test.ts` und `InteractionMarkers.test.ts`, die gewählte Option nach dem Senden `QuickChoice.test.ts`. `afterEach` löscht `interactions.json`, `afterAll` startet die App neu.

- **Auslöser:** Auf der Seite „Entscheidungen“ die Frage wählen, eine Option wählen, „Senden“ mit der Maus.
- **Ergebnis:** Die Markierungen stehen unter dem Rahmen, nie über seiner Fußzeile; der Mausklick trifft „Senden“, im Profil steht genau eine Antwort. Danach steht „Gesendet“, und die gesendete Option bleibt gewählt.
- **Grenzen:** `interactions.json` im Profil, Layout im echten Fenster, Mausklick.

### Journey: „Senden“ bleibt neben den Markierungen klickbar, die Wahl steht nach dem Senden

1. Der Agent fragt „Welche Variante?“, drei Markierungen → unter dem Rahmen „Markierungen“ mit drei Einträgen.
2. „Variante B“ → „Senden“ frei; die Rückmeldung beginnt unter „Senden“, der Klick trifft den Knopf.
3. „Senden“ mit der Maus → im Profil genau eine Antwort `b` nach den drei Markierungen.
4. → „Gesendet“ unter der Wahl, „Variante B“ bleibt gewählt; die Rückmeldung beginnt darunter.

## 13. Eine Session in einem neuen Chat fortsetzen

Datei: `in-neuem-chat-fortsetzen.e2e.mjs` (remote-control/07). Die App startet mit `MINIMAP_E2E_KONTEN=1` (Ersatz-Chat, `tests/e2e/build/account-chat.ts`); `afterEach` startet sie ohne neu und löscht das Journal des Chats. Vorauswahl je Zustand, neuer Worktree samt Zustimmung und die Gründe eines gescheiterten Starts prüft `SessionHandoverDialog.test.ts`.

- **Auslöser:** In der Leseansicht einer Session, die woanders läuft, „In neuem Chat fortsetzen“.
- **Ergebnis:** Ein eigener Chat neben der Leseansicht mit dem Auftrag und den gewählten Teilen als Zitat; die Vorlage bleibt unberührt.
- **Grenzen:** Transkript auf der Platte, Hauptprozess und IPC, Journal der nativen Sessions, zwei Bereiche im Fenster.

### Journey: Der neue Chat steht mit Auftrag und Zitat neben der Leseansicht, die Vorlage bleibt unberührt

1. Umgebung öffnen, wartende Session öffnen → Leseansicht mit „In neuem Chat fortsetzen“.
2. „In neuem Chat fortsetzen“ → „Neuer Worktree“ und „Letzte Antwort“ vorgewählt, „Session starten“ gesperrt.
3. Auftrag schreiben, „Hauptordner“ wählen → „Session starten“ ist frei.
4. „Session starten“ → der Chat mit Auftrag, Zitat und Antwort neben der Leseansicht.
5. → Transkript und Eintrag der Vorlage wie vorher, der Auftrag ging an eine neue Session.

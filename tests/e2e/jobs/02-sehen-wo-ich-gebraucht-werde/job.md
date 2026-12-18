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
- **Ergebnis:** Die Kachel nennt live Zahl und laufende, Namen im Tooltip; die Kopfzeile im Vollbild nennt die Zahl. Das Terminal behält Element und Größe.
- **Grenzen:** Dateiwächter des Hauptprozesses, IPC, Layout im Fenster.

### Journey: Kachel und Kopfzeile nennen die Subagents live, das Terminal bleibt, wie es war

1. Beendete Session im Hintergrund, Umgebung öffnen → ihre Kachel zeigt das Terminal.
2. Zwei Subagents anlegen → Kachel „2 Subagents · 1 läuft“.
3. Tooltip der Zeile → „Explore · Dateien suchen · läuft“, „Prüfen · fertig“.
4. Transkript meldet den laufenden als beendet → „2 Subagents · fertig“.
5. Dreißig weitere → „32 Subagents · 1 läuft“, das Terminal ist dasselbe Element in derselben Größe, die Fußzeile bleibt in der Kachel.
6. Kachel öffnen → Kopfzeile „32 Subagents“.
7. Vollbild → keine Zeile zwischen Kopfzeile und Terminal, das Terminal passt in sein Feld.
8. Ordner `subagents` löschen → die Kopfzeile nennt keine Subagents mehr.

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

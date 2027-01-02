# Job 03: Mit einer Session arbeiten

> Wenn ich einem Agenten etwas sagen will, will ich seine Session öffnen und tippen, damit er weiterarbeitet.

`describe` je Use Case: `Mit einer Session arbeiten › <Use Case>`. Bestand und Herkunft der Fälle: testing/45, `## Comments`.

## Ausgangslage

Aus Nordlicht (`seedFixtures`): Umgebung Nordlicht, die beendete Session „Startseite entwerfen“ (`…0003`) mit Transkript, die wartende Session „Navigation abstimmen“ (Ort *Terminal*).

`ausgangslage.mjs` legt zusätzlich an:

- **Sessions im Hintergrund:** „Startseite entwerfen“ oder eine eigene Session mit Namen als `background`, `idle` in `agents.json`, je Journey mit eigener `attachId`. Ihr Anfang wählt das Verhalten des nachgebauten `claude attach` (`tests/e2e/fixtures/terminal-fixture.cjs`): `scheitert…`, `kaputt…`, `echt…`, `maus…`, `eingabe…` (`fake-claude-prompt.cjs`), sonst ein Prompt mit farbiger Zeile. `afterEach` schreibt `agents.json` der Vorlage zurück (aus `seedFixtures`, nicht von der Platte).
- **Zwischenablage** (Use Case 4): Die Journey hält sie mit `holdClipboard` (tests/e2e/support/clipboard.mjs), eine Sperre gegen parallele Teile; am Ende des Falls steht ihr Text wieder wie vorher; die Ansicht (`host.viewport`) setzt `afterEach` immer zurück. Die Größe des Fensters stellt der Abzweig „Nach einer Größenänderung …“ in seinem `afterEach` wieder her.
- **Transkript** von „Startseite entwerfen“ (Use Case 6): `beforeAll` liest, `afterEach` schreibt es zurück und löscht den Aufruf `eingabe03.json`.

## 1. Neue Session starten

Datei: `neue-session-starten.e2e.mjs`

- **Auslöser:** „Neue Session“ oder „Mit Optionen“ im Raster.
- **Ergebnis:** Im selben Rahmen steht das Terminal der neuen Session; was vorher getippt wurde, kommt als Eingefügtes an.
- **Grenzen:** Hauptprozess (`claude --bg`, nachgebaut), PTY, Fokus, Live-Bereich; im Abzweig das Terminal von `claude --bg` und `agents.json`.

### Journey: Vor dem ersten Bild Getipptes kommt als Eingefügtes in der neuen Session an

1. Umgebung Nordlicht öffnen → „Neue Session“ bedienbar.
2. „Mit Optionen“ → Feld „Erste Nachricht“; die Wahl „Worktree“ nennt die laufenden Sessions im Ordner („Kein Repo · 2 aktiv“, ADR 0024) (README-Bild `neue-session`).
3. „langsamer Start“, „Starten“ → ohne Rückfrage, obwohl die Vorlage laufende Sessions im Ordner hat: Schritte „Aufbau der Session“.
4. „frueh“ tippen → „Schon getippt: frueh“ (ohne Umlaut: unter Linux schickt die Tastatur „ü“ je nach Belegung als „[“).
5. Auf die Schritte klicken, „ klick“ tippen → „Schon getippt: frueh klick“ (README-Bild `start-erstes-bild`).
6. Das erste Bild steht → Schritte weg, die Tastatur im Terminal.
7. Mitschrift `eingabe-langsam` → `frueh klick` als Eingefügtes.

### Journey (Abzweig): Claude Code fragt im Rahmen nach dem Vertrauen; nach „j“ läuft die Session

1. Umgebung Nordlicht öffnen → „Neue Session“ bedienbar.
2. „Neue Session“ → „Startordner geprüft“ (README-Bild `start-schritte`).
3. Zurück ins Raster → Kachel „Session wird gestartet …“.
4. Claude Code soll im Rahmen starten → „Vertraust du diesem Ordner?“.
5. „n“ → Meldung „… ohne neue Session aufgehört“ am Schritt.
6. Live-Bereich → die Meldung genau einmal (README-Bild `start-gescheitert`).
7. „In Minimap bestätigen“ → die Frage wieder.
8. „j“ → das Terminal der Session im selben Rahmen.
9. `agents.json` → die neue Session mit ihrer eigenen Kennung `vertraut-…`.

## 2. Session öffnen und tippen

Datei: `session-oeffnen-und-tippen.e2e.mjs`

- **Auslöser:** Klick auf die Kachel einer Session im Hintergrund, dann Tippen im Terminal.
- **Ergebnis:** Das Vollbild-Terminal zeigt, was `claude attach` zeichnet; Getipptes kommt in der PTY an.
- **Grenzen:** IPC, PTY, Fokus; im Abzweig die Größe des Fensters.

### Journey: Getipptes kommt in der Session an; ihr Terminal behält die Größe zwischen Kachel und Vollbild

1. Umgebung Nordlicht öffnen → die Kachel „Startseite entwerfen“ hat ihr Terminal.
2. Die Kachel zeigt die farbige Zeile aus `attach` → Truecolor `#d77757`.
3. Kachel öffnen → Vollbild-Terminal mit den Spalten und Zeilen der Kachel.
4. „weiter bitte“, Enter → Mitschrift `weiter bitte\r`.
5. Zurück ins Raster → die Kachel hat wieder dieselbe Größe.

### Journey (Abzweig): Nach einer Größenänderung des Fensters zeichnet die Session in der neuen Größe

1. Umgebung Nordlicht öffnen → die Kachel „Neu zeichnen“ zeigt ein Bild von `attach`.
2. Kachel öffnen → das Bild in der Größe des Terminals.
3. Platzhalter → „Starting background service“ und „Attaching“ sind weg.
4. Fenster verkleinern → das Terminal hat eine neue Größe.
5. `attach` zeichnet in der neuen Größe (PTY).

## 3. Aus dem Terminal mit Kürzeln weiter (Plattform-Job: Unit-/Komponententests)

Keine Journey mehr (testing/64). Dass die Kürzel der App unter Windows aus dem Vollbild-Terminal zum Ziel führen und die Session nur Strg+O bekommt, prüfen Unit- und Komponententests im Job „Plattform“ unter Windows (Kürzeltabelle und Tasten des Terminal-Felds). Die Nummer bleibt, damit die übrigen Use Cases ihre Nummer behalten.

## 4. Ausgabe lesen und kopieren

Datei: `ausgabe-lesen-und-kopieren.e2e.mjs`

- **Auslöser:** In langer Ausgabe der Session zurückscrollen, Text markieren, kopieren (`copyTerminalSelection`: Strg+C, unter macOS das Kopieren des Menüs).
- **Ergebnis:** Die Stelle bleibt stehen, auch nach einer Größenänderung; die ganze umgebrochene Zeile liegt in der Zwischenablage.
- **Grenzen:** Fenstergröße, Zwischenablage des Systems.

### Journey: Lange Ausgabe bleibt beim Lesen stehen, die umgebrochene Zeile kommt ganz in die Zwischenablage

1. Umgebung Nordlicht öffnen, Kachel „Unicode-Auswahl“ öffnen → das Bild von `attach`.
2. Lange Ausgabe, zu „Anker 1120“ scrollen → die Stelle steht oben.
3. Weitere Ausgabe → die Stelle bleibt.
4. Fenster breiter und wieder schmal → die Stelle ist wieder da.
5. Die umgebrochene Zeile auswählen → Auswahl über mehrere Zeilen, ganz.
6. Kopieren → Zwischenablage: die Zeile mit Unicode, ganz.

## 5. Wenn das Anhängen scheitert

Datei: `wenn-das-anhaengen-scheitert.e2e.mjs`

- **Auslöser:** Eine Session öffnen, deren `claude attach` scheitert oder endet; „Erneut versuchen“, „Neu verbinden“.
- **Ergebnis:** Der Grund steht an der Kachel oder am Schritt; der Knopf hängt neu an.
- **Grenzen:** PTY (Ende von `attach` vor und nach dem ersten Bild).

### Journey: Kachel und Vollbild nennen den Grund; „Erneut versuchen“ hängt neu an

1. Umgebung Nordlicht öffnen → Kachel „Verbinden gescheitert“ (README-Bild `kachel-gescheitert`).
2. „Erneut versuchen“ auf der Kachel → `attach` startet neu.
3. Das Raster bleibt → die Kachel meldet wieder den Fehler.
4. Kachel öffnen → der Grund aus `attach` am Schritt.
5. Ohne „Attaching“, unter dem Grund die Meldung der App mit „(Code 2)“ (README-Bild `anhaengen-gescheitert`).
6. „Erneut versuchen“ am Schritt → `attach` startet neu.
7. Wieder Grund und „Erneut versuchen“.

### Journey (Abzweig): „Neu verbinden“ hängt wieder an, nachdem attach mit Code 1 endete

1. Umgebung Nordlicht öffnen, Kachel öffnen → das Bild von `attach`.
2. `attach` endet → Meldung mit „Code 1“ (README-Bild `vollbild-beendet`).
3. „Neu verbinden“ → `attach` startet neu.
4. Meldung weg, das Terminal da.

Den Absturz des PTY-Helfers unter Windows (jede Kachel hängt von selbst wieder an, ein Hinweis) prüft keine Journey mehr, sondern der Plattform-Job: Unit-/Komponententests (testing/64).

## 6. Session umbenennen

Datei: `session-umbenennen.e2e.mjs`

- **Auslöser:** „Umbenennen …“ im Menü der Kopfzeile oder ✎ auf der Kachel.
- **Ergebnis:** Die App tippt `/rename <Name>` in die Session; Kopfzeile und Kachel tragen den neuen Namen.
- **Grenzen:** PTY, Transkript und `agents.json` (vom nachgebauten `claude` geschrieben, vom Hauptprozess gelesen).

### Journey: /rename kommt in der Session an; Kopfzeile und Kachel tragen den neuen Namen

1. Umgebung Nordlicht öffnen, Kachel öffnen → das Terminal.
2. „Weitere Aktionen“ → „Umbenennen …“ wird wählbar.
3. „Umbenennen …“, „Aus der Kopfzeile“, Enter → Kopfzeile „Aus der Kopfzeile“.
4. Mitschrift → `/rename Aus der Kopfzeile\r`.
5. Zurück ins Raster → ✎ der Kachel wird wählbar.
6. ✎, „Aus der Kachel“, Enter → Kachel „Aus der Kachel“.
7. Mitschrift → beide `/rename`.

## 7. Session beenden

Datei: `session-beenden.e2e.mjs`

- **Auslöser:** „Beenden“ im Menü der Kopfzeile.
- **Ergebnis:** Die Session ist beendet; Fortschritt und Ergebnis stehen im Fenster, ohne Meldung des Systems.
- **Grenzen:** Rückfrage aus dem Hauptprozess, Dialoge des Systems, `claude stop` (nachgebaut, `agents.json`).

### Journey: Die Session ist beendet, Fortschritt und Ergebnis stehen im Fenster

1. Umgebung Nordlicht öffnen, Kachel öffnen → das Terminal.
2. „Weitere Aktionen“ → „Beenden“ wählbar.
3. „Beenden“ (wo die App nachfragt, bestätigt der Treiber: `confirmStopWhereAsked`) → „Claude Code beendet die Session“.
4. „Session beendet“, keine Meldung des Systems.
5. `agents.json` → ohne die Session.

Die Rückfrage vor dem Trennen eines offenen Terminals unter Windows samt „Abbrechen“ prüft der Plattform-Job: Unit-/Komponententests (testing/64).

## 8. Links aus der Ausgabe öffnen

Datei: `links-aus-der-ausgabe-oeffnen.e2e.mjs` (übernommen von testing/46, Fall 13-links-absichern)

- **Auslöser:** Klick auf einen Link oder Dateipfad in der Ausgabe der Session.
- **Ergebnis:** Nennt der Text ein anderes Ziel als den Link, fragt die App, bevor der Browser öffnet; ein ehrlicher Link öffnet direkt; ein Dateipfad öffnet die Datei im Feld daneben; ein Verweis auf eine Entscheidung der Session öffnet genau diese in der App.
- **Grenzen:** PTY (Ausgabe von `attach` mit OSC 8), Hauptprozess (Browser über `host.mockShell('openUrl')`, Prüfung des Pfads im Dateisystem), Fokus.

### Journey: Vor einem Link, dessen Text ein anderes Ziel nennt, fragt die App; ein ehrlicher öffnet direkt

1. Umgebung Nordlicht öffnen, Kachel „Startseite entwerfen“ öffnen → das Terminal.
2. Über „docs.example.com/hilfe“ fahren → daneben `https://evil.example.net/x`.
3. Klicken → Rückfrage „Link öffnen?“, „Abbrechen“ vorgewählt (README-Bild `link-rueckfrage`).
4. Die Rückfrage zeigt `https://evil.example.net/x`.
5. Esc → die Tastatur im Terminal.
6. Nichts ging an den Browser.
7. Noch einmal, „Im Browser öffnen“ → der Browser bekommt `https://evil.example.net/x`.
8. `https://example.com/gleich` klicken → öffnet ohne Rückfrage.

### Journey (Abzweig): Ein Dateipfad aus der Ausgabe öffnet die Datei im Feld daneben und zeigt sie im Explorer

1. Umgebung Nordlicht öffnen, Ribbon „Dateien“, Kachel öffnen → das Terminal.
2. Über `src/navigation.ts` fahren → Handzeiger, kein Tooltip.
3. Klicken → `src/navigation.ts` im Feld daneben.
4. Das Terminal der Session bleibt sichtbar.
5. Der Explorer zeigt `navigation.ts` gewählt.
6. Nichts ging an den Browser.

### Journey (Abzweig): Ein Verweis auf eine Entscheidung öffnet genau diese; „Zur Session“ führt zurück ins Terminal

agent-driven-interactions/34 und 46. Grenze: Interaktionsspeicher im Profil (`interactions.json`), Ausgabe von `attach` mit OSC 8 und sichtbarem Verweis, PTY-Eingabe der Session.

1. Fragen der Session gespeichert, Nordlicht neu öffnen, Kachel öffnen → im Sessionkopf „Entscheidung Offen“.
2. „Mein Entwurf“ ohne Enter tippen → genau das kommt in der Session an.
3. „Navigation vergleichen“ (OSC 8) klicken → Seite „Entscheidungen“ mit genau dieser Frage, ihrer Session und „Version 1“; an Session und Browser ging nichts.
4. „Zur Session“ → zurück im Terminal derselben Session; „ weiter“ tippen → der Entwurf geht weiter.
5. Den sichtbaren Verweis `minimap://interaction/quiz-1` klicken → die Seite zeigt das Quiz; „Zur Session“.
6. „Fremde Frage“ (Frage einer anderen Session) klicken → nichts öffnet, nichts geht an den Browser.
7. Der Eintrag „Quiz Offen“ im Sessionkopf öffnet die zuletzt gezeigte Frage der Session.

## 9. Wenn das Beenden scheitert

Datei: `wenn-das-beenden-scheitert.e2e.mjs` (übernommen von testing/53, Fall 06-b aus `06-rueckfragen`)

- **Auslöser:** ■ auf der Kachel einer Session im Hintergrund; `claude stop` scheitert.
- **Ergebnis:** Der Grund steht als Hinweis im Fenster, ohne Meldung des Systems; die Session läuft weiter.
- **Grenzen:** `claude stop` (Hauptprozess, nachgebaut, Code 1), Hinweis vom Hauptprozess ans Fenster (IPC), Meldungen des Systems, `agents.json`.

### Journey: Der Grund von Claude Code steht als Hinweis im Fenster, die Session läuft weiter

1. Umgebung Nordlicht öffnen → die Kachel „Beenden scheitert“ (`stopfehler17`) hat ihr Terminal.
2. ■ auf der Kachel (wo die App nachfragt, bestätigt der Treiber) → „„Beenden scheitert“ ließ sich nicht beenden.“ im Stapel unten rechts.
3. Der Hinweis zeigt die Ausgabe von `claude stop` („could not reach the session“).
4. Keine Meldung des Systems.
5. „Schließen“ → der Hinweis ist weg.
6. `agents.json` → die Session läuft weiter.

## 10. Codex im Terminal starten

Datei: `codex-im-terminal.e2e.mjs` (übernommen von testing/58, Fall `70-codex-terminal` aus main)

- **Auslöser:** „Mit Optionen“, Anbieter „Codex“, Session-Art Terminal, „Starten“, ohne Schalter in den Einstellungen (mehrere-konten/15).
- **Ergebnis:** Codex läuft in einem Terminal der App und bekommt den Auftrag unverändert als ein Argument; das Terminal übersteht das Neuladen der Seite mit demselben Prozess.
- **Grenzen:** Einstellungen im Hauptprozess, PTY (Argumente und Tasten des Prozesses, nachgebaut mit `tests/e2e/fixtures/direct-agent.cjs`), Neuladen der Seite.

### Journey: Codex bekommt den Auftrag als ein Argument, und sein Terminal übersteht das Neuladen

1. Umgebung Nordlicht öffnen → kein Terminal.
2. „Mit Optionen“ → Anbieter „Claude Code“.
3. Anbieter „Codex“ → Session-Art Terminal.
4. Auftrag `--model "A B" & %PATH%`, „Starten“ → ohne Rückfrage das Terminal im Feld.
5. → die Argumente des Prozesses: `--` und der Auftrag als eines.
6. Hauptprozess → ein laufendes Terminal von Codex.
7. Enter → der Prozess zählt `PTY-<pid>-1`.
8. Neu laden → das Terminal steht wieder vorn, mit seiner Ausgabe (die Tabs kommen wieder, app-rahmen/95).
9. Zurück zum Raster → genau eine Kachel mit dem Terminal.
10. Kachel öffnen → dasselbe Terminal mit seiner Ausgabe.
11. Enter → derselbe Prozess zählt `PTY-<pid>-2`.
12. „Weitere Aktionen“ › „Terminal schließen“, bestätigen → kein Terminal mehr, auch nicht im Hauptprozess.

## 11. Mit Ollama arbeiten

Datei: `mit-ollama-arbeiten.e2e.mjs` (ollama-integration/08)

- **Auslöser:** „Mit Optionen“, Anbieter „Ollama“, ein Modell mit Werkzeugen, „Mit Dateifreigabe“, „Starten“; im Chat „Einmal erlauben“.
- **Ergebnis:** Das lokale Modell legt nach der Freigabe die Datei im Projekt an; unter dem Eingabefeld stehen die Tokens des Laufs und „lokal“ statt Kosten.
- **Grenzen:** HTTP zum Ersatz für Ollama (`MINIMAP_E2E_OLLAMA=1`, `tests/e2e/build/ollama.ts` mit `tests/fakes/ollama-server.ts`), die eigene Schleife im Hauptprozess, Datei im Projekt.
- **Ausgangslage:** `agents.json` ohne Sessions, damit der Ordner für die Dateifreigabe frei ist (ADR 0024); `afterEach` schreibt die Vorlage zurück und löscht `notiz.md` und die Dateien `ollama-*` im Profil.

### Journey: Nach einer Freigabe liegt die Notiz im Projekt, und der Chat nennt Tokens und „lokal“

1. App mit dem Ersatz für Ollama, Nordlicht öffnen → „Mit Optionen“ bedienbar.
2. „Mit Optionen“, Anbieter „Ollama“ → das erste Modell `gemma3:1b` mit „Nur Chat“ als Wort.
3. Modell `qwen3:1.7b`, „Mit Dateifreigabe“, Erste Nachricht, „Starten“ → die Freigabe für `notiz.md`.
4. „Einmal erlauben“ → die Antwort des Modells im Chat.
5. Unter dem Eingabefeld → `328 ein · 34 aus` und „lokal“.
6. Im Projekt → `notiz.md` mit dem Inhalt aus dem Werkzeugaufruf.

## 12. Im Chat interaktiv darstellen lassen

Datei: `interaktiv-darstellen.e2e.mjs` (agent-driven-interactions/46, Kriterium 3; Weg über den Terminal-Link: Use Case 8)

- **Auslöser:** Im nativen Chat Plus, „Interaktiv darstellen …“, „Anfrage senden“.
- **Ergebnis:** Die Absicht nennt die offene Frage der Session; die Vorschau zeigt die Bitte mit ID und Fassung. Das Öffnen sendet nichts, der Nachrichtenentwurf bleibt; gesendet wird genau die Bitte.
- **Grenzen:** Interaktionsspeicher im Profil (`interactions.json`), Ersatzkonto mit den Interaktionsseiten am Server `minimap` als Fähigkeit (`MINIMAP_E2E_MAIL=1` mit `MINIMAP_E2E_INTERACTIONS=1`, `tests/e2e/build/mail-provider.ts`; nur dann nimmt es auch Dateiverweise an, sonst öffnet das Plus keine Auswahl), Journal der Sessions im Profil (`mail-native-chats/`).
- **Ausgangslage:** eine Session „Gestaltung“ des Ersatzkontos mit der offenen Frage „Navigation vergleichen“; `afterEach` löscht Interaktionsspeicher, Journal und Layouts des Profils.

### Journey: Die Bitte nennt Frage, ID und Fassung; Öffnen sendet nichts, der Entwurf bleibt

1. Session „Gestaltung“ mit offener Frage „Navigation vergleichen“, Chat öffnen → Eingabefeld.
2. „Mein Entwurf“ tippen, Plus, „Interaktiv darstellen …“ → Absicht „Interaktiv darstellen · Navigation vergleichen“, Vorschau mit ID und Fassung.
3. Im Journal → kein Auftrag: Das Öffnen sendet nichts.
4. „Zur Nachricht“ → „Mein Entwurf“ steht unverändert im Eingabefeld.
5. Wieder „Interaktiv darstellen …“, „Anfrage senden“ → im Journal genau die Bitte, der Entwurf bleibt.

## 13. In einem gewählten Konto starten

Datei: `konto-waehlen.e2e.mjs` (mehrere-konten/08, Kriterium 7)

- **Auslöser:** Bei mehreren Konten von Claude Code „Mit Optionen“, „Konto“, „Starten“ oder „Anmelden …“.
- **Ergebnis:** Terminal und Chat laufen im gewählten Konto, mehrere Konten nebeneinander in einem Ordner; ein abgemeldetes Konto meldet sich im Dialog an, danach startet der Chat mit der Nachricht. Der nächste Dialog steht wieder auf dem Standardkonto.
- **Grenzen:** `claude --bg` und `claude auth login` im Ordner des Kontos (nachgebaut), PTY, Kontozustand über den Hauptprozess, Journal der Chats im Profil (`konten-native-chats/`).
- **Ausgangslage:** `MINIMAP_E2E_KONTEN=1` mit einem Ersatz-Chat je Konto (`tests/e2e/build/account-chat.ts`), zwei Ordner neben Nordlicht (`tests/e2e/support/accounts.mjs`); `afterEach` startet die App neu und löscht Konten, Ordner und Journal.

Was darunter liegt: Vorbelegung, Zustände, Limit, Anmelden mit „doppelt“ und Abbruch (`tests/unit/renderer/src/components/dialogs/NewSessionDialog.accounts.test.ts`), Starts ohne Dialog im Standardkonto (`tests/unit/main/agent-inbox/delivery-account.test.ts`, `tests/unit/main/app/workflow-session-delivery.test.ts`, `tests/unit/renderer/src/stores/native-quick-start.test.ts`).

### Journey: Terminal und Chat laufen nebeneinander in drei Konten; ein abgemeldetes meldet sich im Dialog an

1. Drei Konten, „E2E Kunde“ abgemeldet; Umgebung Nordlicht öffnen, „Mit Optionen“ → „Konto“ steht auf „Claude“, alle drei stehen zur Wahl.
2. „E2E Arbeit“, „Starten“ → das Terminal der Session; sie läuft im Ordner dieses Kontos.
3. Zurück ins Raster, „Mit Optionen“ → „Konto“ steht wieder auf „Claude“; „Starten“ → das Terminal.
4. Zurück ins Raster → beide Kacheln, die eine nennt „Claude · E2E Arbeit“.
5. „Mit Optionen“, Session-Art „Chat“, „E2E Kunde“, eine Nachricht → der Knopf heißt „Anmelden …“.
6. „Anmelden …“, „Abo“ → die CLI fragt im Dialog nach dem Code.
7. Code, Enter → der Chat startet mit der Nachricht in „E2E Kunde“.

## 14. Beim Vorführen auf der App zeichnen

Datei: `auf-der-app-zeichnen.e2e.mjs` (app-whiteboards/02 bis 04)

- **Auslöser:** „Auf der App zeichnen“ in der Titelzeile, während eine Session offen ist.
- **Ergebnis:** Mit dem Laserpointer bleibt die Session bedienbar; mit dem Stift nimmt die App nichts an. Striche und Notizen gehören zu ihrer Seite und sind beim Zurückkommen wieder da.
- **Grenzen:** PTY-Eingabe unter der durchsichtigen Fläche, echte Mausklicks durch sie hindurch, Fokus, `inert`.

### Journey: Mit dem Laserpointer bleibt die Session bedienbar; gezeichnet wird je Seite

1. Umgebung Nordlicht öffnen, Kachel öffnen → das Terminal.
2. „Auf der App zeichnen“ → der Laserpointer ist gewählt.
3. Ins Terminal klicken, „ja“ tippen → Mitschrift `ja`.
4. „Stift“, einen Strich ziehen → ein Strich.
5. „xyz“ tippen → das Terminal hat die Tastatur nicht.
6. Doppelklick, „Hier klemmt es“, Esc → die Notiz steht.
7. „Laserpointer“, zurück ins Raster → keine Zeichnung.
8. Durch das Whiteboard die Kachel öffnen → Strich und Notiz sind wieder da.
9. „Stift“, Esc → das Whiteboard ist zu.
10. Ins Terminal klicken, „ ok“ tippen → Mitschrift `ja ok`, ohne „xyz“.

# Job 10: Etwas finden

> Wenn ich weiß, was ich suche, aber nicht wo, will ich es mit einer Suche öffnen.

`describe` je Use Case: `Etwas finden › <Use Case>`. Bestand und Herkunft der Fälle: testing/51, `## Comments`.

## Ausgangslage

Aus Nordlicht (`seedFixtures`): Umgebung Nordlicht mit `README.md`, `docs/Konzept.md` und `src/navigation.ts`, die vier Sessions der Vorlage, darunter die archivierte „Erstes Konzept skizzieren“ und die beendete „Startseite entwerfen“ (`…0003`).

`ausgangslage.mjs` legt je Journey zusätzlich an, was sie braucht, und `afterEach` nimmt es wieder weg:

- **Dateien** (`make`): `viele/` mit 150 Dateien und `viele/zuletzt-ziel.txt` (Use Case 1); Ticket 42 unter `.scratch/ziel/` (Use Case 3); `src/himmel.ts`, `.scratch/notizen/polar.md` und `node_modules/paket/polarlicht.js` (Use Case 4). Gelöscht wird jeweils der oberste Ordner, den es vorher nicht gab.
- **Chat** (`seedChat`): „Projektübergabe“ aus `fixtures/agent-inbox/` unter `.minimap/chats/`, auf Wunsch mit weiteren Nachrichten.
- **Session im Hintergrund** (`runInBackground`): „Startseite entwerfen“ als `background`, `idle` in `agents.json`, je Journey mit eigener `attachId` (mit `zoegert…` hält das nachgebaute `attach` sein erstes Bild zurück). `afterEach` schreibt `agents.json` der Vorlage zurück (aus `seedFixtures`, nicht von der Platte).
- **Seitenleiste:** Der gewählte Reiter bleibt je Ordner im Profil; `afterEach` stellt „Dateien“ wieder ein, und jede Journey wählt ihren Reiter selbst.

`profile/recent-items.json` bleibt, wie die Journeys es hinterlassen; nur die Journey „Im Explorer geöffnete Dateien stehen oben …“ prüft die Liste ohne Eingabe, und sie stellt ihre Reihenfolge selbst her.

## 1. Eine Datei nach ihrem Namen öffnen

Datei: `datei-nach-namen-oeffnen.e2e.mjs`

- **Auslöser:** `/` im Explorer oder **Datei › Datei suchen …** (Cmd+P); ohne Eingabe die Lupe.
- **Ergebnis:** Die Datei steht in der Vorschau, der Baum klappt bis zu ihr auf und zeigt sie markiert. Zuletzt geöffnete Dateien stehen ohne Eingabe oben.
- **Grenzen:** Tastatur und Fokus im Fenster, Dateiliste aus dem Hauptprozess (IPC, Dateisystem), Menü der App im Hauptprozess, Profil im Hauptprozess.

### Journey: Die gefundene Datei steht in der Vorschau und markiert im Baum

1. Umgebung Nordlicht öffnen (mit `viele/`), Reiter „Dateien“ → `README.md` im Explorer.
2. `/` im Explorer → die Suche mit dem Reiter „Dateien“.
3. „zulziel“ tippen → `zuletzt-ziel.txt` ist markiert.
4. Enter → die Datei in der Vorschau.
5. Baum → `zuletzt-ziel.txt` markiert und ganz zu sehen (der Baum scrollte über 150 Einträge zu ihr).

### Journey (Abzweig, Menü des Hauptprozesses): Aus „Datei suchen …“ im Menü gewählt, steht die Datei in der Vorschau

1. Umgebung Nordlicht öffnen (mit `viele/`), Reiter „Dateien“ → `README.md` im Explorer.
2. **Datei › Datei suchen …** → die Suche mit dem Reiter „Dateien“.
3. „eintrag-149“ tippen → `eintrag-149.txt` ist markiert.
4. Enter → die Datei in der Vorschau.

### Journey (Abzweig, Profil): Im Explorer geöffnete Dateien stehen oben, wenn die Suche ohne Eingabe aufgeht

1. Umgebung Nordlicht öffnen, Reiter „Dateien“, „Alle zuklappen“ → `docs` zugeklappt.
2. `docs/Konzept.md` im Explorer öffnen → in der Vorschau.
3. `README.md` im Explorer öffnen → in der Vorschau.
4. `profile/recent-items.json` → nennt `README.md` vor `Konzept.md`.
5. Fenster neu laden → die Seite liest das Profil wie ein neues Fenster.
6. Lupe → unter „Dateien“ zuerst `README.md`, dann `Konzept.md`.

## 2. Eine Session aus der Seitenleiste suchen

Datei: `session-suchen.e2e.mjs`

- **Auslöser:** Strg+F im Umgebungsfenster, `/` im Session-Baum.
- **Ergebnis:** Die Suche steht im Reiter „Sessions“; Esc gibt den Fokus dorthin zurück, wo er war; Enter öffnet die Session im Vollbild, im Baum markiert.
- **Grenzen:** Tastatur und Fokus im Fenster (Rückgabe durch das `<dialog>` des Browsers), Menü „Gehe zu“ im Hauptprozess, Sessions aus dem Hauptprozess, PTY (nachgebautes `attach`).

### Journey: Die gesuchte Session öffnet sich im Vollbild und ist im Baum markiert

1. Umgebung Nordlicht öffnen, „Startseite entwerfen“ läuft im Hintergrund, Reiter „Dateien“ → `README.md` im Explorer.
2. Strg+F im Raster → die Suche mit dem Reiter „Sessions“.
3. Esc → die Suche schließt, die Seitenleiste bleibt bei „Dateien“.
4. **Gehe zu › Sessions** → der Fokus im Session-Baum.
5. `/` → die Suche mit dem Reiter „Sessions“.
6. Esc → der Fokus kehrt in den Session-Baum zurück.
7. `/` und „startseite“ → „Startseite entwerfen“ ist markiert.
8. Enter → das Terminal der Session im Vollbild.
9. Session-Baum → die offene Session ist markiert (`aria-current`).

### Journey (Abzweig, PTY und Fokus): Hängt das Terminal hinter der offenen Suche fertig an, bleibt die Tastatur in der Suche

Übernommen von testing/54 (Fall 05b-c aus dem alten Fall 05b-raster-anhaengen-und-last). Das nachgebaute `attach` für `zoegert…` schickt kein Bild, bis es `eingabe-<attachId>-los` gibt.

1. Umgebung Nordlicht öffnen, „Startseite entwerfen“ hängt im Hintergrund an → ihre Kachel.
2. Kachel öffnen → im Vollbild die Schritte des Aufbaus, noch kein Terminal.
3. Strg+F → die Suche mit dem Reiter „Sessions“, das Feld hat die Tastatur.
4. Das Anhängen endet → das Terminal steht hinter der Suche.
5. → die Tastatur bleibt im Feld der Suche.

## 3. Über die Lupe öffnen, was das Projekt hat

Datei: `ueber-die-lupe-oeffnen.e2e.mjs`

- **Auslöser:** Lupe in der Titelzeile, Strg+K (auch aus dem Terminal).
- **Ergebnis:** Session, Ticket, Chat oder Aktion öffnet sich wie mit einem Klick; die Session im Terminal bekommt keine Taste der Suche.
- **Grenzen:** Sessions, Tickets (`.scratch/`) und Chats (`.minimap/chats/`) aus dem Hauptprozess, Befehle über den Hauptprozess; im Abzweig der echte Tastendruck im Fenster (Seite und Menü), Fokus und PTY.

### Journey: Archivierte Session, Ticket, Chat und Aktion öffnen sich aus der Suche wie mit einem Klick

1. Umgebung Nordlicht öffnen, mit Ticket 42 und dem Chat „Projektübergabe“ → Lupe in der Titelzeile.
2. Lupe, „Erstes Konzept skizzieren“ → markiert, mit „archiviert“.
3. Enter → die Session im Hauptbereich.
4. Lupe, „#42“ → der Reiter „Tickets“.
5. → Ticket 42 „Gesucht“ ist markiert.
6. Enter → das Ticket in den Ticket-Details.
7. Lupe, „Projektübergabe“ → der Chat ist markiert.
8. Enter → der Chat in der Inbox.
9. Lupe, „feature backlog“ → die Aktion „Feature Backlog“ ist markiert.
10. Enter → das Feature Backlog.

### Journey (Abzweig, PTY und Fokus): Aus dem Terminal gesucht, bekommt die Session weder Strg+K noch das Esc der Suche

1. Umgebung Nordlicht öffnen, „Startseite entwerfen“ läuft im Hintergrund → ihre Kachel.
2. Kachel öffnen → die Tastatur ist im Terminal.
3. Strg+K als echter Tastendruck → das Feld der Suche hat die Tastatur.
4. „nav“ tippen → `navigation.ts` unter den Treffern.
5. Esc → die Suche ist zu, die Tastatur wieder im Terminal.
6. „x“ und Esc im Terminal → die Mitschrift `eingabe-<attachId>` enthält genau `x` und Esc (kein Strg+K, kein Esc der Suche davor).

## 4. Text in Dateien und Chats finden

Datei: `text-finden.e2e.mjs`

- **Auslöser:** Reiter „Text“ der Suche, Eingabe ab zwei Zeichen.
- **Ergebnis:** Fundstellen je Datei oder Chat; eine Fundstelle öffnet die Vorschau an ihrer Zeile, eine Nachricht den Chat an ihr.
- **Grenzen:** ripgrep als Prozess des Hauptprozesses (auch `.scratch/`, ohne `node_modules`), Dateisystem, IPC; im Abzweig die Inbox im Hauptprozess.

### Journey: Die Fundstelle öffnet sich in der Vorschau an ihrer Zeile

1. Umgebung Nordlicht öffnen, mit „Polarlicht“ in `src/himmel.ts`, `.scratch/notizen/polar.md` und `node_modules/paket/` → Lupe in der Titelzeile.
2. Lupe, Reiter „Text“ → gewählt.
3. „polarlicht“ tippen → „2 Fundstellen in 2 Dateien“ (`node_modules` zählt nicht).
4. → `polar.md` aus `.scratch` steht als eigene Gruppe da.
5. Fundstelle in Zeile 4 von `himmel.ts` anklicken → die Datei in der Vorschau.
6. Editor → die Schreibmarke steht in Zeile 4 vor „Polarlicht“.

### Journey (Abzweig, Inbox im Hauptprozess): Die Nachricht öffnet sich im Chat, an ihrer Stelle

1. Umgebung Nordlicht öffnen, mit dem Chat „Projektübergabe“ und einer Nachricht über „Sonnenwindböen“ → Lupe in der Titelzeile.
2. Lupe, Reiter „Text“ → gewählt.
3. „sonnenwindböen“ tippen → der Chat steht als Gruppe da.
4. Enter → der Chat in der Inbox.
5. Fokus → auf der Nachricht.

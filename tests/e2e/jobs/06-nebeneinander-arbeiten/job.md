# Job 06: Nebeneinander arbeiten

> Wenn ich zwei Dinge zugleich brauche, will ich sie nebeneinander öffnen und die Anordnung behalten.

`describe` je Use Case: `Nebeneinander arbeiten › <Use Case>`. Bestand und Herkunft der Fälle: testing/47, `## Comments`.

## Ausgangslage

Aus Nordlicht (`seedFixtures`): Umgebung Nordlicht mit `README.md` und `docs/Konzept.md`, die Sessions „Navigation abstimmen“ (`…0001`, wartet), „Dateiliste überarbeiten“ (`…0002`, arbeitet in einem fremden Terminal) und die beendete „Startseite entwerfen“ (`…0003`).

`ausgangslage.mjs` legt zusätzlich an:

- **Sessions im Hintergrund:** „Startseite entwerfen“ (`…0003`) und, wo eine Journey zwei braucht, „Navigation abstimmen“ (`…0001`) als `background`, `idle` in `agents.json`, je Journey mit eigener `attachId`. `afterEach` schreibt `agents.json` der Vorlage zurück (aus `seedFixtures`, nicht von der Platte).
- **Dateien:** `zweite-notiz.md` („zwei“), `dritte-notiz.md` („drei“) und `notiz.txt` („notiz“) im Projekt; `afterEach` schreibt sie zurück, `afterAll` löscht sie.
- **Ticket:** Die Journey mit dem Board legt das Feature Alpha mit dem Ticket „Zwei“ unter `.scratch/alpha/` an (`ticketWithSession`); `afterEach` von Use Case 4 löscht `.scratch/`.
- **Profil:** Breite und Bereich der Seitenleiste (`settings.json`) setzt `afterEach` auf die Vorlage zurück (keine gewählt): über die App, denn der Hauptprozess liest die Datei nur einmal, und in die Datei für den nächsten Start. `workspace-library.json` (Vorlagen und Ansichten) löscht Use Case 6 vor jeder Journey und am Ende, ohne Fenster der Umgebung. `layouts.json` setzt der Rahmen `nordlicht()` zurück.

## 1. Datei neben ein Terminal ziehen

Datei: `datei-neben-ein-terminal.e2e.mjs`

- **Auslöser:** Eine Datei aus dem Explorer an den Rand des Feldes ziehen, in dem eine Session oder eine Shell läuft.
- **Ergebnis:** Die Datei steht in einem Feld daneben; das Terminal läuft weiter, bekommt keinen Pfad und nur dann Tastatur, wenn sein Feld aktiv ist.
- **Grenzen:** Ziehen im Fenster, Fokus, PTY der Session (nachgebautes `attach`), PTY der Shell (`fake-shell.cjs`).

### Journey: README.md steht neben der Session, und nur die aktive Hälfte bekommt die Tastatur

1. Umgebung Nordlicht öffnen, Bereich „Dateien“ im Ribbon, Kachel „Startseite entwerfen“ öffnen → Terminal der Session.
2. `README.md` an den rechten Rand ziehen und halten → „Rechts öffnen“ über dem Feld, noch ein Feld.
3. Loslassen, „abc“ tippen → zwei Felder, die Datei ist aktiv.
4. Ins Terminal klicken → die Tastatur ist im Terminal.
5. „x“ tippen → Mitschrift `x`.
6. Teiler nach links ziehen → der Teiler steht unter 50 %, die Tastatur bleibt im Terminal.
7. „w“ tippen → Mitschrift `xw`.
8. Zurück zum Raster → das Raster steht.
9. Gehe zu › Workspace → zwei Felder, der Teiler steht, wo er stand.
10. Mitschrift `eingabe-<attachId>` → genau `xw`: kein Pfad, nichts aus Schritt 3.

### Journey: README.md öffnet sich am Rand einer Shell daneben, die Shell bekommt nichts

1. Umgebung Nordlicht öffnen, Bereich „Dateien“ im Ribbon, Neues Terminal → Shell im Feld mit der Eingabezeile `fake$`.
2. `README.md` an den rechten Rand der Shell ziehen und halten → „Rechts öffnen“ über dem Feld.
3. Loslassen → zwei Felder, rechts `README.md`.
4. „Pfad?“ in die Shell tippen (Klick ins Terminal) → Puffer der Shell: `fake$ Pfad?`, ohne `README`.

## 2. Session oder Terminal daneben öffnen

Datei: `session-daneben-oeffnen.e2e.mjs`

- **Auslöser:** „Daneben“ in der Kopfzeile eines Feldes, im Popup „Daneben öffnen“ eine Karte wählen oder an einen Rand ziehen.
- **Ergebnis:** Die Session oder das Terminal läuft im Feld daneben; eine Session hängt nur einmal an, ein Terminal startet keinen zweiten Prozess.
- **Grenzen:** Ziehen im Fenster, Fokus, PTY zweier Sessions, Shells im Hauptprozess (`shell.kept()`), Menü des Hauptprozesses.

### Journey: Die zweite Session läuft im Feld daneben und bekommt die Tastatur

1. Umgebung Nordlicht öffnen, Kachel „Startseite entwerfen“ öffnen → Terminal der Session.
2. „Daneben“ → Popup „Daneben öffnen“; „Startseite entwerfen“ ist ausgegraut.
3. Karte „Navigation abstimmen“ an den rechten Rand ziehen und halten → das Popup ist weg, „Rechts öffnen“ über dem Feld.
4. Loslassen → zwei Felder, das rechte ist aktiv.
5. „x“ tippen → Mitschrift der zweiten Session `x`.
6. ✕ am rechten Feld → ein Feld.
7. Zurück zum Raster → die Kachel „Navigation abstimmen“ zeigt ihr Terminal.
8. Mitschriften → die erste Session hat nichts, die zweite genau `x`.

### Journey: Ein Terminal daneben läuft ohne zweiten Prozess, ein neues kommt darunter

1. Umgebung Nordlicht öffnen, Bereich „Dateien“ im Ribbon, Neues Terminal → Shell im Feld, eine Shell im Hauptprozess.
2. Feld schließen (Gehe zu) → der lose Tab zeigt das Raster; die Shell läuft weiter.
3. `README.md` anklicken → die Datei im Feld.
4. „Daneben“ → Popup mit „Neue Session“ und „Neues Terminal“ vorn, die Shell wählbar.
5. Shell wählen, „Rechts öffnen“ → zwei Felder, die Shell im aktiven.
6. Shells im Hauptprozess → dieselbe eine.
7. „Daneben“ an der Shell (im halb so breiten Markdown-Feld steckt es im Menü des Feldes), „Neues Terminal“ wählen, ↓ → drei Felder, die neue Shell im aktiven darunter.
8. Shells im Hauptprozess → zwei, die erste dieselbe wie vorher.

## 3. Felder teilen, verschieben und wechseln

Datei: `felder-anordnen.e2e.mjs`

- **Auslöser:** Rechtsklick auf eine Datei, „Rechts daneben öffnen“ oder „Darunter öffnen“; Kopfzeile eines Feldes ziehen; Gehe zu › Feld oben, Vergrößern, Feld schließen.
- **Ergebnis:** Felder in Spalten und Zeilen; das verschobene Feld behält sein Terminal; die App sagt das aktive Feld an; ✕ gibt den Platz an den Nachbarn.
- **Grenzen:** Kontextmenü und Menü des Hauptprozesses, Ziehen im Fenster, Tastatur, PTY der Session.

### Journey: Drei Felder entstehen über das Menü, die Session wandert mit ihrem Terminal

1. Umgebung Nordlicht öffnen, Bereich „Dateien“ im Ribbon, Kachel „Startseite entwerfen“ öffnen → Terminal der Session.
2. Rechtsklick auf `README.md` → Menü mit „Rechts daneben öffnen“ und „Darunter öffnen“.
3. „Rechts daneben öffnen“ → zwei Felder; die Zeile `README.md` trägt „· im Feld“.
4. Rechtsklick auf `zweite-notiz.md`, „Darunter öffnen“ → drei Felder, ein waagerechter Teiler.
5. Kopfzeile der Session auf den unteren Rand von `zweite-notiz.md` ziehen und halten → „Unten öffnen“ dort.
6. Loslassen → die Session steht als letztes Feld, mit demselben Terminal (es baut sich nicht neu auf).
7. Gehe zu › Feld oben → Ansage „Feld 2 von 3: zweite-notiz.md“.
8. Gehe zu › Vergrößern → „Anordnung wiederherstellen“.
9. Esc → „Vergrößern“, drei Felder.
10. Gehe zu › Feld schließen → zwei Felder.
11. Ins Terminal klicken, „v“ tippen → Mitschrift `eingabe-<attachId>` genau `v`.

## 4. Die Anordnung behalten

Datei: `anordnung-behalten.e2e.mjs`

- **Auslöser:** Zurück zum Raster, Feature Backlog im Ribbon, Fenster schließen, die App neu starten; danach Gehe zu › Workspace oder ein Klick auf den Workspace-Tab.
- **Ergebnis:** Das Raster, das Board und eine Session allein stehen im losen Tab, der Workspace bleibt als eigener Tab stehen (app-rahmen/92). Felder, Teilerlage, aktives Feld und ungespeicherte Änderungen stehen unverändert wieder da, ohne Zurück und ohne Umschalter; nach dem Neustart aus `layouts.json`, mit Breite und Bereich der Seitenleiste.
- **Grenzen:** Menü des Hauptprozesses, Schließen des Fensters, `layouts.json` und `settings.json`, Neustart, Speichern auf die Platte.

### Journey: Felder, Teiler und Ungespeichertes stehen nach dem Raster unverändert wieder da

1. Umgebung Nordlicht öffnen, Bereich „Dateien“ im Ribbon, `README.md` anklicken → ein Feld.
2. Rechtsklick auf `notiz.txt`, „Rechts daneben öffnen“ → zwei Felder, rechts „notiz“.
3. „ neu“ ans Ende tippen → das Feld zeigt Ungespeichertes.
4. Teiler zwei Schritte nach rechts → der Teiler steht über 50 %.
5. Linkes Feld anklicken → es ist aktiv.
6. Zurück zum Raster → keine Rückfrage, das Raster steht.
7. `layouts.json` → zwei Dateien mit relativem Pfad, das linke Feld aktiv, kein ungespeicherter Text.
8. Fenster schließen → Rückfrage wegen ungespeicherter Änderungen; „Abbrechen“ → das Fenster bleibt.
9. Gehe zu › Workspace → zwei Felder, der Teiler steht, wo er stand, rechts „notiz neu“.
10. Rechtes Feld anklicken, Datei › Speichern → `notiz.txt` auf der Platte ist „notiz neu“.

### Journey: Anordnung, Breite und Reiter der Seitenleiste stehen nach dem Neustart wieder da

1. Umgebung Nordlicht öffnen, Kachel „Navigation abstimmen“ → Leseansicht.
2. Gehe zu › Rechts teilen → zwei Felder, rechts „Leeres Feld“.
3. „Datei wählen“, `notiz.txt` → die Datei im rechten Feld.
4. Bereich „Dateien“ im Ribbon, Seitenleiste 80 px breiter ziehen → `settings.json` hat die neue Breite.
5. Zurück zum Raster → die Kachel „Navigation abstimmen“ trägt „in der Anordnung“.
6. `layouts.json` → zwei Felder, das rechte aktiv.
7. App neu starten, Nordlicht öffnen → das Raster steht.
8. Bereich „Dateien“ ist gewählt → die Seitenleiste hat die neue Breite.
9. Gehe zu › Workspace → zwei Felder, rechts aktiv `notiz.txt`.

### Journey: Nach Board und Session eines Tickets stehen die drei Felder mit einem Klick auf ihren Tab wieder da

1. Ticket „Zwei“ im Feature Alpha (`.scratch/alpha/`) nennt „Navigation abstimmen“; Umgebung Nordlicht öffnen, Bereich „Dateien“, `README.md` anklicken → Leiste „README.md, loser Tab, Tab 1 von 1“.
2. `notiz.txt` rechts daneben, `zweite-notiz.md` darunter öffnen → drei Felder, Leiste „Workspace, 3 Felder, Tab 1 von 1“.
3. Bereich „Feature Backlog“ im Ribbon, Feature Alpha → Board Alpha im losen Tab rechts neben dem Workspace-Tab.
4. „Session zu #02 öffnen“ → Leseansicht im losen Tab „Navigation abstimmen, loser Tab, Tab 2 von 2“.
5. Workspace-Tab anklicken → die drei Felder wie zuvor, `zweite-notiz.md` aktiv; der lose Tab bleibt daneben. Kein Zurück, kein Umschalter.

## 5. Frühere Anordnung zurückholen

Datei: `zurueck-und-vor.e2e.mjs`

- **Auslöser:** „Zurück“ und „Vor“ in der Titelleiste.
- **Ergebnis:** Zurück und Vor wirken nur im vorderen Tab, jeder Tab führt seinen eigenen Verlauf; ein Wechsel des Tabs ist kein Schritt (app-rahmen/96). Die frühere Anordnung steht mit ihrem aktiven Feld wieder da, ohne ungespeicherte Änderungen zu verlieren; was es nicht mehr gibt, fällt weg. Verließe eine Datei mit Ungespeichertem dabei den Workspace-Tab, fragt die App vorher (app-rahmen/92: keine behaltene Anordnung mehr).
- **Grenzen:** Kontextmenü des Hauptprozesses, `layouts.json`, Dateiwächter, Rückfrage beim Verwerfen, Datei auf der Platte.

### Journey: Zurück und Vor stellen Anordnungen her, ohne Ungespeichertes zu verlieren

1. Umgebung Nordlicht öffnen, Bereich „Dateien“ im Ribbon, `README.md` anklicken → ein Feld.
2. Rechtsklick auf `notiz.txt`, „Rechts daneben öffnen“ → zwei Felder.
3. „ neu“ ans Ende tippen → das Feld zeigt Ungespeichertes.
4. Rechtsklick auf `zweite-notiz.md`, „Darunter öffnen“ → drei Felder.
5. Gehe zu › Vergrößern → „Anordnung wiederherstellen“.
6. „Zurück“ → zwei Felder, nicht vergrößert, keine Rückfrage, rechts „notiz neu“.
7. „Zurück“ zu `README.md` allein → Rückfrage zu `notiz.txt`; „Abbrechen“ → zwei Felder, rechts „notiz neu“.
8. `layouts.json` → `README.md` und `notiz.txt`, das rechte Feld aktiv.
9. „Vor“ → drei Felder; „Vor“ ist aus.
10. ✕ am Feld von `notiz.txt`, „Verwerfen“ → `notiz.txt` auf der Platte ist unverändert „notiz“.

### Journey: Zurück und Vor wirken nur im vorderen Tab, jeder Tab mit seinem eigenen Verlauf

1. Umgebung Nordlicht öffnen, Bereich „Dateien“ im Ribbon, `README.md` und dann `notiz.txt` anklicken → ein loser Tab `notiz.txt`; „Zurück“ ist an.
2. „Neuer Workspace-Tab“ → der Workspace-Tab steht vorn; „Zurück“ und „Vor“ sind aus.
3. Den losen Tab anklicken → „Zurück“ ist an.
4. „Zurück“ → der lose Tab zeigt `README.md`, der Workspace-Tab bleibt; „Vor“ ist an.
5. Den Workspace-Tab anklicken → „Zurück“ und „Vor“ sind aus; wieder den losen → „Vor“ ist an.
6. „Vor“ → der lose Tab zeigt `notiz.txt`, weiter zwei Tabs.

### Journey: Eine gelöschte Datei fällt beim Zurück weg, ihr Nachbar bekommt den Platz

1. Umgebung Nordlicht öffnen, Bereich „Dateien“ im Ribbon, `README.md` anklicken → ein Feld.
2. Rechtsklick auf `weg.md`, „Rechts daneben öffnen“ → zwei Felder.
3. Rechtsklick auf `dritte-notiz.md`, „Darunter öffnen“ → drei Felder.
4. `weg.md` auf der Platte löschen → die Zeile verschwindet aus dem Explorer.
5. „Zurück“ → ein Feld `README.md` über die ganze Breite, keine Rückfrage.
6. „Vor“ → zwei Felder `README.md` und `dritte-notiz.md`, ohne `weg.md`.

## 6. Anordnung als Vorlage und Ansicht speichern

Datei: `ansichten-speichern.e2e.mjs`

- **Auslöser:** Workspace-Menü: „Neue Vorlage …“, eine Vorlage wählen, „Als Ansicht speichern …“, eine Ansicht wählen; am Tab „Als Workspace speichern …“, „Neuer Workspace-Tab“, „Tab schließen“; eine Ansicht in der Seitenleiste.
- **Ergebnis:** Eine Vorlage legt leere Plätze an; eine Ansicht stellt Felder, Teilerlage und aktives Feld wieder her, mit derselben Shell, auch nach dem Neustart; was fehlt, steht als Lücke da. Jede Ansicht öffnet als eigener Workspace-Tab oder bringt ihren Tab nach vorn; ein geschlossener bleibt in der Bibliothek (app-rahmen/93).
- **Grenzen:** Dialoge im Fenster, Shells im Hauptprozess, `workspace-library.json`, Neustart.

### Journey: Zwei Ansichten stellen Felder, Teiler und aktives Feld wieder her, mit derselben Shell

1. Umgebung Nordlicht öffnen, Workspace-Menü, „Neue Vorlage …“, „Groß links“, Name „Review-Aufteilung“ → die Vorlage steht im Menü mit „3 Felder“.
2. Vorlage wählen → drei leere Felder.
3. „Datei wählen“ im ersten Feld, `notiz.txt` → die Datei im ersten Feld.
4. „Neues Terminal“ im zweiten Feld → eine Shell im Hauptprozess.
5. „Als Ansicht speichern …“, „Review breit“ → die Statusleiste nennt „Review breit“.
6. „Als Ansicht speichern …“, „Review kompakt“ → die Statusleiste nennt „Review kompakt“.
7. „Datei wählen“ im dritten Feld, `zweite-notiz.md`; Teiler zwei Schritte nach links → das erste Feld ist schmaler.
8. „Review breit“ wählen → sein Tab öffnet, wie gespeichert: `notiz.txt` im ersten Feld, die Shell im zweiten und aktiv, das dritte leer, die Felder wie vorher.
9. „Review kompakt“ wählen → das dritte Feld zeigt `zweite-notiz.md` und ist aktiv, die Felder wie in Schritt 7; Datei und Shell sind nach „Review breit“ umgezogen, ihre beiden Felder hier leer (ein Zuhause über alle Tabs, app-rahmen/94).
10. Shells im Hauptprozess → dieselbe eine wie in Schritt 4.

### Journey: Eine Ansicht übersteht den Neustart, ihr Terminal steht als Lücke da

1. Umgebung Nordlicht öffnen, Workspace-Menü, „Neue Vorlage …“, „Groß links“, Name „Review-Aufteilung“, Vorlage wählen → drei leere Felder.
2. „Datei wählen“ im ersten Feld, `notiz.txt`; „Neues Terminal“ im zweiten Feld → Datei und Shell.
3. „Als Ansicht speichern …“, „Review breit“ → die Statusleiste nennt „Review breit“.
4. App neu starten, Nordlicht öffnen → die Statusleiste nennt „Review breit“.
5. Gehe zu › Workspace → drei Felder, im ersten „notiz“.
6. Das zweite Feld → „Gespeichertes Terminal nicht verfügbar“, „Session oder Terminal wählen“ bedienbar; keine Shell im Hauptprozess.

### Journey: Zwei Workspaces stehen als eigene Tabs nebeneinander; ein geschlossener öffnet aus der Seitenleiste wieder

1. Umgebung Nordlicht öffnen, Gehe zu › Workspace → der Tab „Workspace“ vorn, ein leeres Feld.
2. „Datei wählen“, `notiz.txt`; Kontextmenü des Tabs, „Als Workspace speichern …“, „Review breit“ → der Tab heißt „Review breit“.
3. „Neuer Workspace-Tab“ → „Workspace 2“ vorn, ein leeres Feld; „Review breit“ bleibt in der Leiste.
4. „Datei wählen“, `zweite-notiz.md`; „Als Ansicht speichern …“, „Review kompakt“ → der Tab heißt „Review kompakt“.
5. Klick auf den Tab „Review breit“ → `notiz.txt`; Klick auf „Review kompakt“ → `zweite-notiz.md`.
6. Kontextmenü des Tabs „Review breit“, „Tab schließen“ → der Tab ist weg; die Seitenleiste nennt „Review breit“ ohne „offen“, „Review kompakt“ mit „offen · 1 Feld“.
7. „Review breit“ in der Seitenleiste → sein Tab vorn mit `notiz.txt`, „offen“; die Bibliothek im Hauptprozess kennt beide.

## 7. Im losen Tab nachsehen

Datei: `im-losen-tab-nachsehen.e2e.mjs`

- **Auslöser:** Klick auf eine Kachel im Raster oder eine Datei im Explorer.
- **Ergebnis:** Das Ziel steht im losen Tab und ersetzt dessen Inhalt; gibt es keinen, entsteht er rechts neben dem aktiven Tab. Ein Workspace-Tab wird nie ersetzt (app-rahmen/92).
- **Grenzen:** PTY der Session (nachgebautes `attach`), Kontextmenü des Hauptprozesses, Dateien auf der Platte.

### Journey: Kachel und Explorer ersetzen den Inhalt des losen Tabs, der Workspace-Tab bleibt stehen

1. „Startseite entwerfen“ läuft im Hintergrund; Umgebung Nordlicht öffnen, Kachel „Startseite entwerfen“ → Terminal, Leiste „Startseite entwerfen, loser Tab, Tab 1 von 1“.
2. Zurück zu den Sessions, Kachel „Navigation abstimmen“ → Leseansicht, weiter ein loser Tab „Navigation abstimmen, loser Tab, Tab 1 von 1“.
3. Bereich „Dateien“, Rechtsklick auf `README.md`, „Rechts daneben öffnen“ → zwei Felder, Leiste „Workspace, 2 Felder, Tab 1 von 1“.
4. `notiz.txt` anklicken → Leiste „Workspace, 2 Felder, Tab 1 von 2“ und „notiz.txt, loser Tab, Tab 2 von 2“; ein Feld mit „notiz“.
5. `zweite-notiz.md` anklicken → weiter zwei Tabs, der lose heißt „zweite-notiz.md, loser Tab, Tab 2 von 2“.
6. Workspace-Tab anklicken → Session und `README.md` wie zuvor.

## 8. Zwischen Workspace-Tabs wechseln

Datei: `zwischen-tabs-wechseln.e2e.mjs`

- **Auslöser:** Klick auf einen anderen Workspace-Tab, Strg+Tab, Strg+Bild auf und Mod+Umschalt+Bild ab aus dem Terminal, „Alle Tabs“ mit Suche, „Neuer Workspace-Tab“, „Tab schließen“ im Kontextmenü eines Tabs, „In Tab verschieben …“ im Menü eines Felds.
- **Ergebnis:** Sessions und Shells in Tabs dahinter laufen weiter, ohne neues `attach` und ohne neue Shell, auch wenn ihr Feld in einen anderen Tab umzieht (app-rahmen/100); eine geänderte Datei übersteht den Wechsel ohne Rückfrage und steht danach unverändert da; erst Schließen ihres Tabs fragt, einmal (app-rahmen/94, Entscheidung 21).
- **Grenzen:** PTY der Session (nachgebautes `attach`, das seine Starts in `eingabe-<attachId>.starts` zählt), Shells im Hauptprozess (`shell.kept()`), Rückfrage im Fenster, Datei auf der Platte.

### Journey: Terminals in Tabs dahinter laufen weiter: kein neues attach, keine zweite Shell

1. „Startseite entwerfen“ läuft im Hintergrund; Umgebung Nordlicht öffnen, Kachel „Startseite entwerfen“ → Terminal.
2. Bereich „Dateien“, Rechtsklick auf `README.md`, „Rechts daneben öffnen“ → zwei Felder, der Workspace-Tab vorn.
3. „Neuer Workspace-Tab“, „Neues Terminal“ im leeren Feld → „Workspace 2“ vorn mit der Shell, eine Shell im Hauptprozess.
4. Viermal zwischen den beiden Tabs wechseln → jeweils das Terminal der Session oder die Shell im vorderen Tab.
5. Im ersten Tab ins Terminal klicken, Strg+Tab, dann Strg+Bild auf → „Workspace 2“ vorn, dann wieder der erste; nichts geht an `claude` (app-rahmen/98).
6. Ins Terminal klicken, Mod+Umschalt+Bild ab → der erste Tab steht an zweiter Stelle und bleibt vorn; nichts geht an `claude` (app-rahmen/99).
7. „Alle Tabs“, „2“ ins Suchfeld, Enter → die Liste ist zu, „Workspace 2“ vorn (app-rahmen/99).
8. Starts von `attach` → genau einer; Shells im Hauptprozess → dieselbe eine.
9. Zurück im ersten Tab „x“ ins Terminal tippen → Mitschrift `x`, weiter ein Start.
10. „Weitere Aktionen“ der Session, „In Tab verschieben …“, „Workspace 2“ → „Workspace 2“ vorn, die Session rechts neben der Shell; der erste Tab hat ein Feld (app-rahmen/100).
11. „y“ ins umgezogene Terminal tippen → Mitschrift `xy`, weiter ein Start.

### Journey: Eine geänderte Markdown-Datei übersteht den Wechsel ohne Rückfrage; erst Schließen des Tabs fragt

1. Umgebung Nordlicht öffnen, Bereich „Dateien“, `zweite-notiz.md` anklicken, Rechtsklick auf `notiz.txt`, „Rechts daneben öffnen“ → zwei Felder im Workspace-Tab.
2. „Quelltext“ in `zweite-notiz.md`, „ neu“ ans Ende tippen → „zwei neu“, das Feld zeigt Ungespeichertes.
3. „Neuer Workspace-Tab“ → „Workspace 2“ vorn, keine Rückfrage.
4. Ersten Tab anklicken → „zwei neu“ mit Ungespeichertem, keine Rückfrage; auf der Platte „zwei“.
5. Wieder „Workspace 2“, am ersten Tab „Tab schließen“ → eine Rückfrage zu `zweite-notiz.md`; „Abbrechen“ → der Tab bleibt.
6. Noch einmal „Tab schließen“, „Verwerfen“ → der Tab ist weg; `zweite-notiz.md` auf der Platte ist „zwei“.

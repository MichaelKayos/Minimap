# Job 05: Agenten Kontext geben

> Wenn ein Agent eine Datei kennen soll, will ich sie ihm übergeben, ohne den Pfad zu tippen.

`describe` je Use Case: `Agenten Kontext geben › <Use Case>`. Bestand und Herkunft der Fälle: testing/42, `## Comments`.

## Ausgangslage

Aus Nordlicht (`seedFixtures`): Umgebung Nordlicht mit `README.md` und Ordner `docs` (`docs/Konzept.md`), die beendete Session „Startseite entwerfen“ (`…0003`).

`ausgangslage.mjs` legt zusätzlich an:

- **Session im Hintergrund:** „Startseite entwerfen“ als `background`, `idle` in `agents.json`, je Journey mit eigener `attachId` (die Mitschrift `eingabe-<attachId>` wächst sonst über Journeys hinweg). `afterEach` schreibt `agents.json` der Vorlage zurück (aus `seedFixtures`, nicht von der Platte).

Keine weiteren Dateien.

## 1. Datei auf die Session ziehen

Datei: `datei-auf-die-session-ziehen.e2e.mjs`

- **Auslöser:** Eintrag aus dem Explorer auf das Terminal einer Session im Vollbild ziehen.
- **Ergebnis:** `@pfad ` steht in der Eingabe der Session, nicht abgeschickt; die Tastatur ist im Terminal.
- **Grenzen:** Ziehen im Fenster, Fokus, IPC, PTY (nachgebautes `attach`).

### Journey: Datei und Ordner stehen als @pfad in der Eingabe der Session, ohne Enter

1. Umgebung Nordlicht öffnen, Ribbon „Dateien“ → Kachel „Startseite entwerfen“ zeigt ihr Terminal.
2. `README.md` auf die Kachel im Raster ziehen → das Raster bleibt, keine Session öffnet sich.
3. Kachel öffnen → Vollbild mit dem Terminal der Session.
4. `README.md` aufs Terminal ziehen → die Tastatur ist im Terminal.
5. Ordner `docs` aufs Terminal ziehen → die Tastatur ist im Terminal.
6. Mitschrift `eingabe-<attachId>` → genau `@README.md ` und `@docs `, je als Eingefügtes, ohne Enter (auch: nichts aus Schritt 2).

## 2. Datei über das Menü in die Session einfügen

Datei: `datei-ueber-das-menue-einfuegen.e2e.mjs`

- **Auslöser:** Rechtsklick auf einen Eintrag im Explorer, „In „<Session>“ einfügen“.
- **Ergebnis:** `@pfad ` steht in der Eingabe der Session, nicht abgeschickt; die Tastatur ist im Terminal.
- **Grenzen:** Kontextmenü des Systems (Hauptprozess), IPC, Fokus, PTY.

### Journey: README.md steht über „In „Startseite entwerfen“ einfügen“ in der Eingabe der Session

1. Umgebung Nordlicht öffnen, Ribbon „Dateien“, Kachel „Startseite entwerfen“ öffnen → Vollbild mit dem Terminal der Session.
2. Rechtsklick auf `README.md` → Menü mit „In „Startseite entwerfen“ einfügen“, wählbar.
3. Eintrag wählen → die Tastatur ist im Terminal.
4. Mitschrift `eingabe-<attachId>` → genau `@README.md ` als Eingefügtes, ohne Enter.

## 3. Dateien und Bild aus der Zwischenablage einfügen (Plattform-Job: Unit-/Komponententests)

Keine Journey mehr (testing/64). Dass unter Windows Strg+V kopierte Dateien als volle Pfade und ein Bild als Alt+V an die Session gibt, prüfen Unit- und Komponententests im Job „Plattform“ unter Windows. Die Nummer bleibt, damit die übrigen Use Cases ihre Nummer behalten.

## 4. Neue Session mit Datei starten

Datei: `neue-session-mit-datei.e2e.mjs`

- **Auslöser:** Rechtsklick auf eine Datei im Explorer, „Neue Session mit Datei…“.
- **Ergebnis:** Der Dialog „Neue Session“ hat `@pfad` in der ersten Nachricht.
- **Grenzen:** Kontextmenü des Systems (Hauptprozess), IPC, Dialoge im Fenster.

### Journey: Die Datei steht als @pfad in der ersten Nachricht der neuen Session

1. Umgebung Nordlicht öffnen, Ribbon „Dateien“ → `README.md` im Explorer.
2. Rechtsklick auf `README.md` → Menü mit „Neue Session mit Datei…“.
3. Eintrag wählen → „Neue Session mit Vorlage“, „Mit der Datei README.md“, „Keine Vorlage“ gewählt, Prompt `@README.md `.
4. „Recherche ohne Ticket“ wählen → Prompt beginnt mit `/research @README.md`.
5. „Weiter“ → Dialog „Neue Session“, „Erste Nachricht“ beginnt mit `/research @README.md`, „Startordner“ bedienbar, „Modell“ zur Wahl.

## 5. Pfad an eine Shell geben

Datei: `pfad-an-eine-shell-geben.e2e.mjs`

- **Auslöser:** Eintrag aus dem Explorer auf eine Shell im Feld ziehen.
- **Ergebnis:** Der absolute Pfad in der Schreibweise der Shell steht in der Eingabezeile, mit Leerzeichen dahinter, ohne Enter; die Tastatur ist in der Shell.
- **Grenzen:** Ziehen im Fenster, Fokus, IPC, PTY der Shell (`fake-shell.cjs`).

### Journey: Datei und Ordner stehen als absolute Pfade in der Eingabezeile der Shell

1. Umgebung Nordlicht öffnen, Ribbon „Dateien“ → `README.md` im Explorer.
2. „Neues Terminal“ → Shell im Feld mit der Eingabezeile `fake$`.
3. `README.md` auf die Shell ziehen → die Tastatur ist in der Shell.
4. Ordner `docs` auf die Shell ziehen → die Tastatur ist in der Shell.
5. Puffer der Shell → `fake$ <Pfad README.md> <Pfad docs> ` in einer Eingabezeile (gequotet wie die Shell des Systems, `shellQuotedPath`), nichts abgeschickt.

## 6. Ansicht an einen fremden Agenten geben

Datei: `ansicht-an-einen-fremden-agenten-geben.e2e.mjs` (agenten-zugriff/08)

- **Auslöser:** Ein fremder Agent (MCP-Client mit benanntem Client-Token) fragt `view_show`; der Nutzer erteilt den Zugriff in der Anfrage, sieht ihn in der Liste der Statusleiste und beendet ihn in derselben Liste der Einstellungen (agenten-zugriff/17).
- **Ergebnis:** Erst `access-pending`, nach „Erteilen“ die Ansicht des Fensters mit Datei als Verweis, nach „Beenden“ `access-revoked`.
- **Grenzen:** MCP-Endpunkt über HTTP (`/mcp/minimap`), Tor und Register der Zugriffe im Hauptprozess, Anfrage und Statusleiste im Fenster. Das Client-Token legt der Treiber an (`host.clientTokens`), bis die Oberfläche es kann (agenten-zugriff/15b); den Blick (`view_capture`) ergänzt agenten-zugriff/09.

### Journey: Ein fremder Client liest nach der Erteilung Datei und Zeile, nach dem Beenden access-revoked

1. Nordlicht öffnen, Endpunkt auf einem freien Port starten, `README.md` öffnen → die Vorschau zeigt die Datei.
2. Client-Token „E2E-Client“ für Nordlicht anlegen → ein Token.
3. `view_show` → `access-pending`; die Statusleiste zeigt „E2E-Client fragt an“.
4. Anfrage öffnen, „Erteilen“ (Ansicht) → die Anfrage schließt, die Statusleiste zeigt „E2E-Client liest mit“.
5. `view_show` → `subject` ist die Datei `README.md`, `text` nennt „Datei · README.md“.
6. Statusleiste öffnen → die Liste nennt „E2E-Client“ mit „Beenden“.
7. „Einstellungen“ → dieselbe Liste unter *Zugriff*; dort „Beenden“ → „Kein Zugriff“.
8. `view_show` → `access-revoked`.

## 7. Sich vom Agenten etwas zeigen lassen

Datei: `sich-vom-agenten-etwas-zeigen-lassen.e2e.mjs` (agenten-zugriff/10)

- **Auslöser:** Ein fremder Agent mit der Stufe Steuern ruft `open_view` auf.
- **Ergebnis:** Hat der Nutzer die Hände frei, steht das Board da, und „Zurück“ führt zur Ansicht davor. Liegt der Fokus in einem Feld oder klickte er eben, bleibt die Ansicht, und ein Vorschlag mit „Öffnen“ steht da.
- **Grenzen:** MCP-Endpunkt über HTTP, Tor und Zugriffe im Hauptprozess, die Nachricht ans Fenster und seine Antwort, Verlauf der Ansichten, Fokus.

### Journey: Der Agent öffnet das Board, der Nutzer geht zurück; beim Tippen kommt nur ein Vorschlag

1. Nordlicht mit dem Feature „Zeigen“ öffnen, Endpunkt starten, `README.md` öffnen, Client-Token „E2E-Zeiger“ anlegen → die Vorschau zeigt die Datei.
2. `open_view` (Board) → `access-pending`; Anfrage öffnen, Stufe Steuern ist gewählt, „Erteilen“ → die Anfrage schließt.
3. `open_view`, sobald der Nutzer zwei Sekunden nichts tat → `shown`, das Board steht da, kein Vorschlag.
4. „Zurück“ → wieder die Datei.
5. `open_view` nach ebenso langer Ruhe → wieder das Board; Fokus ins Suchfeld, `open_file` mit `README.md` → `suggested`, das Board bleibt, der Vorschlag nennt „Datei · README.md“, der Fokus bleibt im Feld.
6. „Öffnen“ → die Datei, der Vorschlag ist weg.
7. `open_file` mit `../fremd.md` → `outside-scope`, die Datei bleibt.

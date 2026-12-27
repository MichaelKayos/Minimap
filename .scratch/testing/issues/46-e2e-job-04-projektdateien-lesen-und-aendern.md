---
stage: build
---

# 46: E2E Job 04 „Projektdateien lesen und ändern“ als Journeys

**Früher:** `technik/210`

**What to build:** Die Fälle aus 03-explorer-loeschen, 08-vorschau-und-canvas, 10-vorschau-code, 11-datei-bearbeiten, 13-links-absichern, 23-html-vorschau unter `tests/e2e/fake/` werden zu Journeys in `tests/e2e/jobs/04-projektdateien-lesen-und-aendern/`, nach unten verschoben oder gestrichen.

**Type:** task

**Blocked by:** 42

**Status:** ready-for-agent

Strategie: `docs/e2e-teststrategie.md`. Rezept: `docs/howto/e2e-journey.md`. Plan: `.scratch/testing/specs/e2e-journeys.md`. Job-Story und Spalte „heute“: Job-Katalog der Strategie, Job 04. Eigene Dateien: 03-explorer-loeschen, 08-vorschau-und-canvas, 10-vorschau-code, 11-datei-bearbeiten, 13-links-absichern, 23-html-vorschau.

## Abnahmekriterien

- [x] `tests/e2e/jobs/04-projektdateien-lesen-und-aendern/job.md` enthält die Job-Story, die Use Cases mit Auslöser und Ergebnis und je Use Case die Titel seiner Journeys.
- [x] Unter `## Comments` steht die Bestandstabelle: jeder Fall der eigenen Dateien → 1 (Journey), 2 (nach unten) oder 3 (streichen) → Ziel. Fälle, die zu einem anderen Job gehören, liegen als Journey in dessen Ordner, wenn es ihn schon gibt; sonst bleiben sie unter `tests/e2e/fake/` stehen, und der Kommentar im Ticket dieses Jobs nennt sie als seine Fälle.
- [x] Jeder Use Case hat eine Journey für den Hauptweg, höchstens drei Abzweige über eine andere Grenze, jede Journey höchstens zwölf Schritte mit je einem `expect`.
- [x] Für jeden Fall der Kategorie 2 gibt es den Unit- oder Komponententest unter dem Pfad aus der Tabelle.
- [x] Für jede Journey ist „Rot sehen“ (Schritt 7 des Rezepts) gemacht; der scheiternde Schritt steht in der Tabelle.
- [x] Die eigenen Fälle unter `tests/e2e/fake/` sind gelöscht, auch solche, die andere Tickets unter `## Comments` an dieses übergeben haben. `minimumPassed.fake` in `tests/e2e/run.mjs` ist eine Untergrenze mit Puffer: die Zahl der im Lauf bestandenen Fälle und Journeys, abgerundet auf 90 %, damit plattformabhängig übersprungene Fälle und ungleiche Shards nicht scheitern.
- [x] Ändert das Ticket `tests/e2e/support/shared.mjs`, `tests/e2e/support/driver.mjs`, `tests/e2e/fixtures/fixtures.mjs` oder `tests/e2e/run.mjs`, steht das unter `## Comments`; solche Tickets werden nacheinander gemergt.
- [x] Die README-Bilder dieser Dateien entstehen in den Journeys mit `readmeShot`, und `npm run screenshots` liefert weiter alle sechs Bilder.
- [ ] `MINIMAP_E2E_GREP='Projektdateien lesen und ändern' npm run test:e2e -- --stage=fake` und `npm run check` laufen grün.

## Comments

### Übergabe von 44 (14. Dezember 2026)

Ein Fall aus `tests/e2e/fake/02-umgebung-und-sessions.e2e.mjs` gehört zu Job 04 (Explorer als Schublade im schmalen Fenster, Fokus im Baum und in der Vorschau), übergeben von 44:

- „hält den Tastaturfokus im schmalen Explorer und führt ihn beim Zurückgehen ins Raster“, `02-umgebung-und-sessions.e2e.mjs:21`

Die Datei enthält daneben nur noch einen Fall für 53; sind beide eingeordnet, fällt sie weg.
### Bestandstabelle (14. Dezember 2026)

Kategorien: **1** Schritt einer Journey; **2 neu** gehört nach unten, Test neu geschrieben (rot gesehen, dann grün); **3** gestrichen, eine Journey oder ein bestehender Test prüft dasselbe (Datei:Zeile selbst nachgesehen); **4** gestrichen ohne Test darunter (Verlust genannt). Use Cases und Journeys: `tests/e2e/jobs/04-projektdateien-lesen-und-aendern/job.md`. Tests unter `tests/unit/`, Pfade ab dort. Teilfälle zusammengesetzter `test(…)` als Teilzeilen.

**`03-explorer-loeschen.e2e.mjs`** (gelöscht)

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 03-a „aktualisiert den Explorer und öffnet den Dialog für eine neue Session“ | 03:47 | | |
| · neue Datei von außen erscheint, gelöschte verschwindet | 03:52 | 1 | UC 1 „README und Code stehen in der Vorschau …“, Schritte 3 und 4 |
| · „Alle zuklappen“ im Reiter Dateien | 03:60 | 2 neu | `renderer/src/components/frame/SidePanel.test.ts`, describe „„Alle zuklappen“ im Reiter „Dateien“ (46)“; Wirkung im Explorer: `FileExplorer.test.ts:101` |
| · „Neue Session“ mit Alt öffnet den Dialog | 03:63 | 2 neu | `renderer/src/components/sessions/NewSessionCard.test.ts`, describe „„Neue Session“ mit Alt (46)“ |
| · README-Bild `neue-session` | 03:72 | anderer Job | Job 03, UC 1 „Vor dem ersten Bild Getipptes …“, Schritt 2 „Mit Optionen“ (derselbe Dialog, leer); eine Zeile in der vorhandenen Datei, siehe Abweichungen |
| 03-b „springt im Baum per Tippen, mit „Alle zuklappen“ über dem Baum und ohne Fußleiste (dateien/23)“ | 03:77 | | |
| · keine Fußleiste, kein Suchfeld, kein Ordnerwechsel im Explorer | 03:79 | 3 | `FileExplorer.test.ts:170`, `:175`; `EnvironmentView.ssr.test.ts:43` |
| · „Alle zuklappen“ über dem Baum, nur im Reiter Dateien | 03:83 | 3 | `FileExplorer.test.ts:175`; der neue Test in `SidePanel.test.ts` (Knopf im Platz über dem Baum, `v-show` des Reiters) |
| · Tippen springt, Pause beginnt ein neues Wort, erste Taste nach dem Laden | 03:98 | 3 | `FileExplorer.test.ts:212`; `renderer/src/explorer/explorer-navigation.test.ts:30`, `:35`; `FileExplorer.selection.test.ts:221` |
| · Bild auf und ab | 03:113 | 3 | `FileExplorer.test.ts:229`; `explorer-navigation.test.ts:96` |
| 03-c „löscht über „Löschen …“ im Menü und eine Mehrfachauswahl mit Entf in den Papierkorb (dateien/24)“ | 03:126 | | |
| · „Löschen …“ im Menü, Rückfrage nennt Eintrag | 03:150 | 1 | UC 4 „Gelöschte Einträge liegen im Papierkorb, die offene Ansicht schließt sich“, Schritte 2 bis 5 |
| · Esc in der Rückfrage löscht nichts | 03:157 | 3 | `renderer/src/components/dialogs/AskDialog.test.ts:45`; `renderer/src/stores/deleting.test.ts:137` (ohne Ja bleibt die Datei) |
| · Cursor geht auf den nächsten Eintrag | 03:167 | 3 | `FileExplorer.selection.test.ts:103` |
| · Umschalt-Klick, Esc, Umschalt+Pfeil, Strg/Cmd-Klick | 03:174 | 3 | `FileExplorer.selection.test.ts:27`, `:38`, `:46`, `:56`; Strg-Klick als Schritt 7 von UC 4 |
| · zwei mit Entf, Rückfrage „2 Einträge …“, Vorschau schließt | 03:190 | 1 | UC 4, Schritte 6 bis 10 |
| · „Offen in Minimap“ in der Rückfrage | 03:193 | 3 | `deleting.test.ts:122` |
| · ungespeicherte Änderungen: „Trotzdem löschen“, „Abbrechen“ vorgewählt | 03:204 | 3 | `deleting.test.ts:68`; `AskDialog.test.ts:34` |
| 03-d „löscht einen aufgeklappten Ordner mit offener Datei, fragt ohne Papierkorb eigens und warnt vor .minimap (dateien/24)“ | 03:234 | | |
| · Ordner mit offener Datei: eine Rückfrage, die sie nennt | 03:261 | 3 | `deleting.test.ts:122`; dieselben Grenzen wie UC 4, Schritte 8 bis 10 |
| · Canvas mit Ungeschriebenem: „Trotzdem löschen“, schreibt sich nicht neu | 03:274 | 3 | `deleting.test.ts:68`; `renderer/src/composables/use-canvas-document.states.test.ts:27` |
| · ohne Papierkorb: zweite Frage, Abbrechen, Endgültig löschen | 03:308 | 1 | UC 4 (Abzweig) „Ohne Papierkorb fragt die App eigens; erst „Endgültig löschen“ löscht“ |
| · `.minimap`: Warnung, Hinweis mit Grund des Ports, nicht EACCES | 03:324 | 1 | UC 4 (Abzweig) „Was sich nicht löschen lässt, nennt ein Hinweis mit Grund; vor .minimap warnt die Rückfrage“ |

**`08-vorschau-und-canvas.e2e.mjs`** (gelöscht)

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 08-a „zeigt Markdown und Code in der Vorschau und führt zurück ins Raster“ | 08:30 | 1 | UC 1 „README und Code stehen in der Vorschau …“, Schritte 5 bis 8 („Gerendert“ zurück: `FilePreview.test.ts:177`) |
| 08-b „Canvas: öffnen, verschieben, von außen ändern“ | 08:72 | 1 | UC 3 „Verschobener Knoten, neuer Textknoten und Kante stehen in plan.canvas …“, Schritte 1, 2, 6, 7 |
| 08-c „Canvas: mehrere Dateiknoten zeigen alle ihre Vorschau (architecture/63)“ | 08:109 | 3 | `renderer/src/components/canvas/CanvasView.test.ts:144` (Oberfläche); `main/explorer/canvas-watch.test.ts:88` (Hauptprozess meldet je Datei); die Grenze Canvas–Hauptprozess überquert UC 3 |
| 08-d „Canvas: Doppelklick legt einen Textknoten mit Fokus an, Ziehen vom Griff legt eine Kante an“ | 08:138 | | |
| · Doppelklick, Fokus, Text in der Datei | 08:165 | 1 | UC 3, Schritte 3 und 4 |
| · Kante vom Griff | 08:178 | 1 | UC 3, Schritt 5 |
| · Ende der Kante umhängen | 08:224 | 3 | `CanvasView.test.ts:228`; `renderer/src/canvas/interaction.test.ts:301` |
| 08-e „nutzt für Markdown die ganze Breite, auch schmal und mit Front Matter“ | 08:259 | 1 | UC 1 (Abzweig) „Breites Markdown füllt die Vorschau auch im schmalen Fenster …“, Schritte 1 bis 4; Front Matter auch `renderer/src/preview/frontmatter.test.ts:81` |
| 08-f „bricht lange Inhalte in Markdown-Tabellen um“ | 08:327 | 1 | UC 1 (Abzweig), Schritt 5 |

**`10-vorschau-code.e2e.mjs`** (gelöscht)

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 10-a „nummeriert die Zeilen in Code und Text, aber nicht in gerendertem Markdown“ | 10:20 | | |
| · Nummern in Text und Code, keine im gerenderten Markdown, im Quelltext schon | 10:35 | 3 | `renderer/src/components/preview/FilePreview.test.ts:163`, `:170`, `:177` |
| · kopiert ohne Nummern (Zwischenablage) | 10:38 | 1 | UC 1 „README und Code …“, Schritt 9 |
| · letzte Nummer auf Höhe der letzten Zeile; Spalte bleibt beim waagerechten Rollen stehen | 10:44 | 4 | Reine Darstellung (CSS `position: sticky`, gleiche Zeilenhöhe), happy-dom misst nicht; Größen von Textfeld und Darstellung: `FilePreviewContent.test.ts:64`. Verlust: dass die Spalte beim Rollen stehen bleibt und die Nummern auf Zeilenhöhe liegen, prüft nichts mehr |
| · Code-Blöcke im gerenderten Markdown ohne Nummern, ohne Lesebreite | 10:76 | 3 | `FilePreview.test.ts:177`; `renderer/src/components/preview/MarkdownView.test.ts:8`; Breite: UC 1 (Abzweig), Schritt 3 |
| 10-b „führt aus Markdown und SVG nichts aus und bleibt in der App“ | 10:107 | 1 | UC 5 (Abzweig) „Markdown und SVG führen nichts aus und holen nichts aus dem Netz; nur der Netzlink geht an den Browser“ |

**`11-datei-bearbeiten.e2e.mjs`** (behält nur 11-f und 11-g)

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 11-a „ändert Text direkt in der Vorschau, zeigt ein * und speichert mit Cmd+S“ | 11:107 | 1 | UC 2 „Die Änderung steht nach „Speichern“ in der Datei …“, Schritte 1 bis 4; Farben und Nummern beim Tippen `FilePreview.test.ts:163`; * nach Rückgängig von Hand `renderer/src/composables/use-edit-model.test.ts:290` |
| 11-b „hält die Schreibmarke beim Tippen im sichtbaren Teil und die Nummern auf Höhe der Zeilen“ | 11:137 | 4 | Das Textfeld wächst mit dem Text (`FilePreviewContent.test.ts:64`, `renderer/src/preview/line-count.test.ts:26`); dass der Browser die Schreibmarke ins Bild rollt, prüft nichts mehr (Verlust, kein eigener Code dafür) |
| 11-c „schreibt nur in das aktive Feld“ | 11:168 | 3 | `FilePreview.test.ts:321`; `renderer/src/preview/file-view.test.ts:225`; das Menü „Datei › Speichern“ überquert UC 2 |
| 11-d „macht Eingaben rückgängig, stellt sie wieder her und kopiert ohne Zeilennummern“ | 11:198 | 3 | Rückgängig im Textfeld ist der Browser; * danach `use-edit-model.test.ts:290`; kopieren ohne Nummern UC 1, Schritt 9 |
| 11-e „fragt, wenn eine Datei mit Änderungen die Detailansicht verlässt; „Abbrechen“ lässt alles, wie es war“ | 11:235 | | |
| · Esc fragt, „Speichern“ schreibt | 11:244, 11:269 | 1 | UC 2, Schritte 5 bis 8 |
| · „Abbrechen“, Esc im Dialog, „Verwerfen“ | 11:246 | 3 | `renderer/src/stores/editing.test.ts:76`, `:87`, `:97`; `renderer/src/stores/view.navigate.test.ts:50` |
| · andere Datei an derselben Stelle fragt | 11:257 | 3 | `editing.test.ts:106` (Rückfrage beim Verlassen ist eine, gleich welcher Auslöser); mit Anordnung fragt es nicht: `renderer/src/stores/terminals.editing.test.ts:90` |
| 11-f „fragt beim Wechseln der Umgebung, bevor das alte Fenster sich schließt“ | 11:281 | anderer Job | Job 12 „Nichts verlieren“, 53 (Übergabe dort); bleibt in der Datei |
| 11-g „fragt beim Schließen des Fensters und beim Beenden der App“ | 11:310 | anderer Job | Job 12, 53; bleibt in der Datei |
| 11-h „lädt ohne * still nach“ | 11:340 | 1 | UC 2 (Abzweig) „Ohne * lädt die Datei still nach …“, Schritt 3 |
| 11-i „behält beim stillen Nachladen Auswahl und Scrollstand“ | 11:353 | 1 | UC 2 (Abzweig), Schritte 2 bis 4; Kürzen der Auswahl `FilePreview.test.ts:346` |

**`13-links-absichern.e2e.mjs`** (gelöscht)

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 13-a „fragt vor einem Link, dessen Text ein anderes Ziel nennt, und öffnet einen ehrlichen direkt“ | 13:93 | anderer Job (1) | Job 03, UC 8 „Vor einem Link, dessen Text ein anderes Ziel nennt, fragt die App; ein ehrlicher öffnet direkt“ (`jobs/03-mit-einer-session-arbeiten/links-aus-der-ausgabe-oeffnen.e2e.mjs`, neu), mit README-Bild `link-rueckfrage` |
| 13-b „öffnet einen Dateipfad aus der Ausgabe im Feld daneben und zeigt ihn im Explorer (terminal/59)“ | 13:176 | anderer Job (1) | Job 03, UC 8 (Abzweig) „Ein Dateipfad aus der Ausgabe öffnet die Datei im Feld daneben und zeigt sie im Explorer“; fehlender Pfad kein Link: `renderer/src/terminal/file-links.test.ts:76` |
| 13-c „springt beim Klick auf pfad:zeile:spalte und pfad:zeile zu dieser Stelle im Editor (terminal/60)“ | 13:224 | 3 | `renderer/src/terminal/path-candidates.test.ts:30`; `renderer/src/components/terminal/TerminalPane.test.ts:305`; `renderer/src/components/preview/FilePreview.jump.test.ts:33`, `:44`, `:56`; Grenze PTY → Datei im Feld: UC 8 (Abzweig) in Job 03 |
| 13-d „fragt vor „Im Standardprogramm öffnen“ bei einer .bat, „Im Ordner zeigen“ ist die Vorgabe“ | 13:293 | 1 | UC 6 „Eine .bat startet erst nach „Öffnen“; die Vorgabe zeigt sie nur im Ordner“; Text und Knöpfe auch `main/explorer/open-entry.test.ts:84` |

**`23-html-vorschau.e2e.mjs`** (gelöscht)

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 23-a „rendert eine HTML-Datei abgeschottet: Skripte laufen, nichts erreicht das Netz, Links gehen über die Leiste“ | 23:123 | 1 | UC 5 „Eine HTML-Datei läuft abgeschottet: nichts erreicht das Netz, Links gehen erst über die Leiste an den Browser“ |
| 23-b „eine Endlosschleife in der Datei hält die App nicht auf“ | 23:203 | 1 | UC 5 (Abzweig) „Eine Endlosschleife in einer HTML-Datei hält die App nicht auf“ |
| 23-c „zeigt eine HTML-Datei über 20 MB nicht gerendert, aber den Anfang des Quelltexts“ | 23:221 | 3 | `renderer/src/components/preview/FilePreview.html.test.ts:70`; `main/explorer/preview.test.ts:82`; `renderer/src/preview/html-mode.test.ts:26` |

**Was in `tests/e2e/fake/` stehen bleibt:** `11-datei-bearbeiten.e2e.mjs` nur 11-f und 11-g (Job 12, 53), mit `editor`, `mark`, `dialog`, `choose`, `read`, `typeAtEnd`, `make`, `leaveDiscarding`. Gelöscht: `03-explorer-loeschen`, `08-vorschau-und-canvas`, `10-vorschau-code`, `13-links-absichern`, `23-html-vorschau`.

**Neu, über die alten Fälle hinaus:** Schritte 5 bis 9 des Abzweigs von UC 2 (mit `*` eine Änderung von außen, Speichern fragt mit „Überschreiben“). Die Job-Story verspricht „ohne fremde Änderungen zu überschreiben“, und keine E2E prüfte das; darunter `FilePreview.test.ts:367`, `editing.test.ts:23`, `use-edit-model.test.ts:246`.

### Entscheidungen und Abweichungen (14. Dezember 2026)

- **Use Cases:** sechs, geschnitten nach dem, was der Nutzer auslöst: ansehen, ändern und speichern, Canvas, löschen, fremde Inhalte ansehen, im Standardprogramm öffnen. Schutz (Strategie: kein eigener Job) steckt in Use Case 5 (HTML-Vorschau, Markdown, SVG) und 6 (Programme aus dem Projekt fragen nach); die Links aus der Ausgabe einer Session liegen in Job 03 als Use Case 8 (neue Datei `links-aus-der-ausgabe-oeffnen.e2e.mjs`, Eintrag in dessen `job.md`), weil Auslöser und Grenze (PTY) dort liegen.
- **Job 12 statt Job 04:** 11-f (Umgebung wechseln) und 11-g (Fenster schließen, App beenden) passen fast wörtlich auf die Job-Story von Job 12 „Nichts verlieren“. Der Ordner fehlt noch; die Fälle bleiben in `11-datei-bearbeiten.e2e.mjs`, Übergabe unter `## Comments` in 53.
- **Darstellung ohne Test darunter (Kategorie 4):** Ob die Zeilennummern beim waagerechten Rollen stehen bleiben und auf Zeilenhöhe liegen und ob der Browser die Schreibmarke ins Bild rollt, misst happy-dom nicht, und Textvergleiche auf CSS wären keine Prüfung. Was der Nutzer am deutlichsten merkt (volle Breite, Umbruch in Tabellen, Scrollstand beim Nachladen), bleibt als Schritt in einer Journey; der Rest ist gestrichen, der Verlust steht in der Tabelle.
- **README-Bild `neue-session`:** Kein Weg in Job 04 endet natürlich im Dialog „Neue Session“ (mit offener, geänderter Datei fragt die App dabei nicht, `new-session.ts:379`). Der Dialog ist derselbe, den Job 03 im Schritt „Mit Optionen“ öffnet; dort steht jetzt `readmeShot('neue-session')` (eine Zeile in `neue-session-starten.e2e.mjs`, Schritt 2, und der Hinweis in Job 03 `job.md`). Geprüft mit `run.mjs --screenshots --shard=1/1` und dem Filter „Neue Session starten“: das Bild entsteht, leerer Dialog, „Starten“ bedienbar. `readmeShot('link-rueckfrage')` steht jetzt in Job 03, Use Case 8; das Bild gehört nicht zu den sechs, die `run.mjs` nach `docs/screenshots` kopiert (Lauf mit `--screenshots` gefiltert auf Use Case 8: grün, 0 von 6, wie vorher mit 13).
- **Gemeinsame Dateien:** `shared.mjs`, `driver.mjs`, `fixtures.mjs` und `run.mjs` unverändert.

### Rot sehen (14. Dezember 2026)

Je Journey eine Wirkung im Produkt zurückgenommen, `npm run build:e2e`, gefilterter Lauf (fake), danach `src/` per `git checkout` zurück und neu gebaut; `git status` unter `src/` ist sauber. Mehrere Wirkungen je Lauf, jede in einer anderen Journey.

| Journey | Zurückgenommene Wirkung | Scheiternder Schritt |
| --- | --- | --- |
| 04/1 README und Code … (Hauptweg) | Explorer übernimmt neue Listen für `docs` nicht (`stores/explorer.ts`, `onListing`) | 3 „Live-Notiz.md entsteht von außen in docs“ |
| 04/1 Breites Markdown … | `max-width: 40ch` auf `.markdown-view` (`MarkdownView.vue`) | 3 „Artikel und Blöcke nutzen die ganze Breite“ |
| 04/2 Die Änderung steht nach „Speichern“ … | Befehl Speichern ruft `saveNow` nicht (`FilePreview.vue:260`) | 3 „Datei › Speichern“ |
| 04/2 Ohne * lädt still nach … | Hinweis `changed` bleibt aus (`use-edit-model.ts:89`) | 6 „Die Datei ändert sich wieder von außen: ein Hinweis …“ |
| 04/3 Canvas | Ziehen schreibt die neue Lage nicht (`CanvasView.vue`, `moveNodes`) | 2 „Knoten „Drei“ nach rechts oben ziehen“ |
| 04/4 Gelöschte Einträge … | Löschen schickt keine Pfade an den Hauptprozess (`deleting.ts`, `api.explorer.delete`) | 4 „„Löschen““ |
| 04/4 Ohne Papierkorb … | Zweite Frage `confirmPermanent` übersprungen (`deleting.ts:151`) | 3 „„Löschen“: die zweite Frage …“ |
| 04/4 Was sich nicht löschen lässt … | Warnungen für `.minimap` leer (`deleting.ts`, `sensitiveIn`) | 2 „Rechtsklick auf .minimap, „Löschen …“: eigene Warnung“ |
| 04/5 HTML-Datei läuft abgeschottet | Header `Content-Security-Policy` des Rahmens entfernt (`preview-frame.ts:22`) | 7 „Bis hier erreichte nichts einen Lauscher, auch nicht preconnect“ |
| 04/5 Markdown und SVG … | Netzlink geht nicht an den Browser (`MarkdownView.vue`, `openExternal`) | 3 „„Dateilink“, dann „Netzlink“ …“ |
| 04/5 Endlosschleife | Site Isolation abgeschaltet (`windows.ts`: `disable-site-isolation-trials`, `IsolateSandboxedIframes` aus). Beobachtet: der Rahmen erscheint nicht, danach meldet die Nachbereitung „Die App läuft nicht.“; vermutlich lief die Schleife im Prozess der App | 1 „Umgebung Nordlicht öffnen, Schleife.html öffnen“ |
| 04/6 Eine .bat startet erst nach „Öffnen“ | Rückfrage `startsProgram` übersprungen (`open-entry.ts:41`) | 2 „Rechtsklick, „Im Standardprogramm öffnen“: die App fragt“ |
| 03/8 Vor einem Link, dessen Text ein anderes Ziel nennt … | `linkNamesTarget` sagt immer ja (`terminal-links.ts`) | 3 „Klicken: die Rückfrage nennt das Ziel …“ |
| 03/8 Ein Dateipfad aus der Ausgabe … | Dateilinks werden nie gemeldet (`file-links.ts`, `linksAt`) | 2 „Über „src/navigation.ts“ fahren: ein Link mit Handzeiger …“ |

Erster Versuch für 04/4 (Hauptweg): `mainView.closeDeletedFiles` abgeschaltet blieb grün, weil die Vorschau auch schließt, wenn der Explorer die Datei verschwinden sieht. Der Schritt prüft also, was der Nutzer sieht, nicht welcher der beiden Wege greift; als Wirkung zählt deshalb das Löschen selbst.

### E2E-Läufe (fake, mit Sperre, 14. Dezember 2026)

| Lauf | Filter | Bestanden / übersprungen / gescheitert | Dauer |
| --- | --- | --- | --- |
| 1 | Projektdateien lesen und ändern | 10 / 0 / 2 (Zwischenablage; Markdown öffnet ohne Editor → `.txt`) | 1,7 min |
| 2 | Projektdateien lesen und ändern | 11 / 0 / 1 (Schritt 9 „Ganze Vorschau kopieren“, Zwischenablage) | 76 s |
| 3 | Mit einer Session arbeiten | 9 / 0 / 5 (2 eigene: Rolle `alertdialog`, Namen; 3 fremde, alle Zwischenablage oder Fokus bei gesperrtem Bildschirm) | 207 s |
| 4 | Ungespeicherte Änderungen nicht verlieren (Rest in fake/11) | 2 / 0 / 0 | 26 s |
| 5 | Links aus der Ausgabe öffnen | 2 / 0 / 0 | 22 s |
| 6 | Neue Session starten, `--screenshots --shard=1/1` | 2 / 0 / 0, Bild `neue-session.png` entsteht | 23 s |
| R1, R2, R2b, R3 | Rot sehen (siehe oben) | jeweils rot am erwarteten Schritt | 234 s, 50 s, 25 s, 146 s |
| 7 | Links aus der Ausgabe öffnen, `--screenshots --shard=1/1`, nach dem Zurückbauen | 2 / 0 / 0 | 23 s |
| 8 | Neue Session starten, `--screenshots --shard=1/1`, nach dem Zurückbauen | 2 / 0 / 0, `neue-session.png` (1 von 6) | 26 s |

Der Bildschirm dieses Rechners war während aller Läufe gesperrt (`LogonUI` läuft); dann erreicht kein Prozess die Zwischenablage von Windows. Der Schritt „Ganze Vorschau kopieren“ (04/1) und die Kopier-Schritte in Job 03 scheitern hier deshalb; die Journey ist nicht umgebaut. Der Schritt ist auf diesem Rechner also nicht grün gesehen; die Kopier-Schritte in Job 03 scheitern im selben Lauf gleich.

- 2026-12-14, Orchestrator: gebaut in Welle 3, Prüfung am Ende. Commits 9c5819cb8 bis 95f4b83a9. Gezielt 11 von 12 grün; UC 1 Schritt 9 (Zwischenablage) scheiterte bei gesperrtem Bildschirm, Nachweis im Gesamtlauf offen. Journeys +14 (davon 2 in Job 03), alte Fälle -26; 11-f und 11-g an 53. Der übergebene Fall 02-b aus 44 kam nach dem Start dieses Tickets und bleibt für 54.

- 2026-12-14, Orchestrator, Gesamtprüfung: `npm run check` auf da3a35991 grün (885 Testdateien, 9766 Tests bestanden, 36 übersprungen; Build, Budget und fallow ohne Befund). `npm run quality:change -- --base 5c84227d1` ohne neuen Befund.
  - Voller Fake-Lauf (Windows, Bildschirm gesperrt): 123 bestanden, 1 übersprungen, 8 gescheitert, 16,9 min, Untergrenze 117 erfüllt. 7 Fehler sind die Journeys mit Zwischenablage (01 nachinstallieren, 02 beendete-nachlesen, 03 ausgabe-lesen und Strg+V, 04 datei-ansehen, 05 Zwischenablage, 11 ausgabe-der-shell): bei gesperrtem Bildschirm ist die Zwischenablage für alle Prozesse unerreichbar. 1 Fehler `04/dateien-loeschen:76` (Entf erreichte den Explorer nicht), im Lauf von Job 04 allein grün (12 bestanden, nur datei-ansehen an der Zwischenablage gescheitert): wackelig, beobachten.
  - Fehlt: ein voller Lauf bei entsperrtem Bildschirm, am besten `npm run test:e2e:parallel` (Journeys 04 datei-ansehen und dateien-loeschen), dazu „Rot sehen“ für die Zwischenablage-Journeys. Deshalb bleiben die Kriterien mit grünem `test:e2e`/GREP-Lauf offen.

- 2026-12-14, Orchestrator, Lauf bei entsperrtem Bildschirm auf 2ea36d91e: `npm run test:e2e:parallel` grün (fake in 4 Teilen: 130 bestanden, 1 übersprungen; real 4, sprache 1, englisch 1 grün; 267 s). Unter Last einmal gescheitert, einzeln grün: `jobs/03-…/session-oeffnen-und-tippen.e2e.mjs:48` „Getipptes kommt in der Session an …“ (wackelt, beobachten). Alle Journeys mit Zwischenablage grün; rot gesehen mit zurückgenommenem `api.clipboard.writeText` (TerminalPane.vue, ShellTerminal.vue) und `readPaste` (TerminalPane.vue): 03 Ausgabe kopieren (:82), 03 Strg+V (:154), 11 Ausgabe der Shell (:118) scheitern am erwarteten Schritt. `npm run check` grün (s. o.).

- 2026-12-14, Orchestrator: Nach dem Merge von origin/main (5791be685) ist der Job im vollen Lauf rot (Rückfrage zu parallelen Schreibern, Strg+Umschalt+R, Markdown-Vorschau u. a. aus main). Zurück in die Bauspalte, Kriterium „E2E grün“ wieder offen; Nachzug in 58.

- 2026-12-15, Orchestrator, Stand 24ac7fdac (main gemergt, testing/56–58 gemergt): `npm run test:e2e:parallel` grün ohne Wiederholung (fake 139 bestanden, 1 übersprungen; real 31, sprache 1, englisch 1; 466 s). `quality:change -- --base origin/main` ohne Befund. `npm run check`: Tests grün (13423), scheitert nur in `fallow health` an `src/renderer/src/components/frame/EnvironmentView.vue:224` (Template, kognitiv 16), Datei gegenüber origin/main unverändert, also aus main. Darum bleibt das Kriterium mit `npm run check` offen.

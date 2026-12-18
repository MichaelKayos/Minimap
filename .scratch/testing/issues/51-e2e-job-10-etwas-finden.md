---
stage: verify
---

# 51: E2E Job 10 „Etwas finden“ als Journeys

**Früher:** `technik/215`

**What to build:** Die Fälle aus 18-datei-suchen, 32-suche, 32-suche-text, 32b-suche-quellen unter `tests/e2e/fake/` werden zu Journeys in `tests/e2e/jobs/10-etwas-finden/`, nach unten verschoben oder gestrichen.

**Type:** task

**Blocked by:** 42

**Status:** ready-for-agent

Strategie: `docs/e2e-teststrategie.md`. Rezept: `docs/howto/e2e-journey.md`. Plan: `.scratch/testing/specs/e2e-journeys.md`. Job-Story und Spalte „heute“: Job-Katalog der Strategie, Job 10. Eigene Dateien: 18-datei-suchen, 32-suche, 32-suche-text, 32b-suche-quellen.

## Abnahmekriterien

- [x] `tests/e2e/jobs/10-etwas-finden/job.md` enthält die Job-Story, die Use Cases mit Auslöser und Ergebnis und je Use Case die Titel seiner Journeys.
- [x] Unter `## Comments` steht die Bestandstabelle: jeder Fall der eigenen Dateien → 1 (Journey), 2 (nach unten) oder 3 (streichen) → Ziel. Fälle, die zu einem anderen Job gehören, liegen als Journey in dessen Ordner, wenn es ihn schon gibt; sonst bleiben sie unter `tests/e2e/fake/` stehen, und der Kommentar im Ticket dieses Jobs nennt sie als seine Fälle.
- [x] Jeder Use Case hat eine Journey für den Hauptweg, höchstens drei Abzweige über eine andere Grenze, jede Journey höchstens zwölf Schritte mit je einem `expect`.
- [x] Für jeden Fall der Kategorie 2 gibt es den Unit- oder Komponententest unter dem Pfad aus der Tabelle.
- [x] Für jede Journey ist „Rot sehen“ (Schritt 7 des Rezepts) gemacht; der scheiternde Schritt steht in der Tabelle.
- [x] Die eigenen Fälle unter `tests/e2e/fake/` sind gelöscht, auch solche, die andere Tickets unter `## Comments` an dieses übergeben haben. `minimumPassed.fake` in `tests/e2e/run.mjs` ist eine Untergrenze mit Puffer: die Zahl der im Lauf bestandenen Fälle und Journeys, abgerundet auf 90 %, damit plattformabhängig übersprungene Fälle und ungleiche Shards nicht scheitern.
- [x] Ändert das Ticket `tests/e2e/support/shared.mjs`, `tests/e2e/support/driver.mjs`, `tests/e2e/fixtures/fixtures.mjs` oder `tests/e2e/run.mjs`, steht das unter `## Comments`; solche Tickets werden nacheinander gemergt.
- [x] `MINIMAP_E2E_GREP='Etwas finden' npm run test:e2e -- --stage=fake` und `npm run check` laufen grün.

## Comments

### Übergabe von 44 (14. Dezember 2026)

Zwei Fälle zur Suche der App aus dem Session-Baum gehören zu Job 10, übergeben von 44:

- „/ im Baum öffnet die Suche mit „Sessions“: Esc schließt sie, Enter öffnet den Treffer (suche/07)“, `22-session-baum.e2e.mjs:45` (die Datei enthält nur noch ihn)
- „Strg+F öffnet die Suche mit „Sessions“; im Feature Backlog fokussiert es den Filter der Seite, aus der Seitenleiste die Suche (suche/07, Q13)“, `22b-session-baum-menue.e2e.mjs:94`

Hilfen: `tests/e2e/support/session-tree.mjs`. `22b-session-baum-menue.e2e.mjs` enthält daneben Fälle für 47 und 48.

### Bestandstabelle (14. Dezember 2026)

Kategorien: **1** Schritt einer Journey; **2** gehört nach unten, der Test ist neu zu schreiben; **3** gestrichen, eine Journey oder ein bestehender Test prüft dasselbe (Datei:Zeile selbst nachgesehen). Use Cases und Journeys: `tests/e2e/jobs/10-etwas-finden/job.md`. Kein Fall gehört zu einem anderen Job; Kategorie 2 kam nicht vor, denn unter jedem Fall ohne Grenze liegt schon ein Test.

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 18-a „öffnet mit `/` im Baum, zeigt bei Enter die Datei und scrollt im Baum zu ihr“ | 18:60 | 1 | UC 1 „Die gefundene Datei steht in der Vorschau und markiert im Baum“; Verdrahtung von `/` auch `SidePanel.test.ts:139` |
| 18-b „öffnet aus dem Menü mit „Dateien“; Strg+Enter öffnet die Datei daneben“ | 18:75 | | |
| · „Datei suchen …“ im Menü öffnet mit „Dateien“, Enter öffnet | 18:77 | 1 | UC 1, Abzweig „Aus „Datei suchen …“ im Menü gewählt, steht die Datei in der Vorschau“ |
| · Strg+Enter öffnet daneben | 18:88 | 3 | `AppSearch.files.test.ts:107` (Strg+Enter ruft `showFileBeside`), `tests/unit/renderer/src/stores/view.navigate.test.ts:163`; ist schon eine Datei offen, teilt auch Enter (`src/renderer/src/frame/main-view.ts`, `open`), darum sah die Journey den Unterschied nicht (Rot sehen) |
| 18-c „öffnet sich nicht über einem Dialog“ | 18:95 | 3 | `tests/unit/renderer/src/stores/dialogs.test.ts:55` (über keinem Overlay) und `:64` (über einem Dialog nicht); der Weg aus dem Menü ist derselbe wie im Abzweig von UC 1 |
| 18-d „liegt über dem Terminal, das Esc erst nach dem Schließen wieder bekommt“ | 18:111 | 1 | UC 3, Abzweig „Aus dem Terminal gesucht, bekommt die Session weder Strg+K noch das Esc der Suche“ (zusammen mit 32-d, dieselben Grenzen); geöffnet mit Strg+K statt über das Menü |
| 32-a „auf der Startseite öffnet die Lupe die Suche mit nur „Alle“ und „Aktionen““ | 32-suche:37 | 3 | `AppSearch.test.ts:154` (Reiter, Platzhalter, nur „Ordner öffnen …“); Lupe auf der Startseite `TitleBar.test.ts:95`; Rückgabe des Fokus durch das `<dialog>`: UC 2 Schritt 6, UC 3 Abzweig Schritt 5 |
| 32-b „die Lupe öffnet sie im Ordner; „>“ wechselt zu den Aktionen; Esc gibt den Fokus zurück“ | 32-suche:49 | 3 | Lupe öffnet: UC 3 Schritt 2; Platzhalter `AppSearch.test.ts:52`; Schnellaktionen `:60`; „>“ `:89`, `app-search.test.ts:36`; Fokus wie 32-a |
| 32-c „Enter führt eine Aktion aus: „Feature Backlog““ | 32-suche:64 | 1 | UC 3 „Archivierte Session, Ticket, Chat und Aktion öffnen sich aus der Suche wie mit einem Klick“, Schritte 9 und 10 |
| 32-d „Mod+K öffnet sie auch mit dem Fokus im Terminal, das die Taste nicht bekommt“ | 32-suche:80 | | |
| · Mod+K als echter Tastendruck, Esc, Terminal bekommt nichts | 32-suche:108 | 1 | UC 3, Abzweig, Schritte 3 bis 6 |
| · Strg+Tab wechselt den Reiter | 32-suche:111 | 3 | `app-search-keys.test.ts:49`, `AppSearch.test.ts:102` |
| 32-e „zuletzt verwendet: eine im Explorer geöffnete Datei steht nach dem Neustart oben unter „Dateien““ | 32-suche:125 | 1 | UC 1, Abzweig „Im Explorer geöffnete Dateien stehen oben, wenn die Suche ohne Eingabe aufgeht“, ohne Neustart (siehe unten) |
| 32-text-a „findet eine Zeile mit ripgrep, gruppiert je Datei, und öffnet die Datei an der Zeile“ | 32-suche-text:33 | 1 | UC 4 „Die Fundstelle öffnet sich in der Vorschau an ihrer Zeile“ |
| 32-text-b „findet den Text einer Nachricht in einem Chat und öffnet den Chat an der Nachricht“ | 32-suche-text:83 | 1 | UC 4, Abzweig „Die Nachricht öffnet sich im Chat, an ihrer Stelle“ |
| 32b-a „eine archivierte Session: gekennzeichnet, Enter öffnet sie im Hauptbereich“ | 32b:28 | 1 | UC 3 Hauptweg, Schritte 2 und 3 |
| 32b-b „„#42“ findet Ticket 08; Enter öffnet es in den Ticket-Details“ | 32b:39 | 1 | UC 3 Hauptweg, Schritte 4 bis 6 |
| 32b-c „ein Chat: Enter öffnet ihn in der Inbox“ | 32b:61 | 1 | UC 3 Hauptweg, Schritte 7 und 8 |
| 22-c (übergeben von 44) „/ im Baum öffnet die Suche mit „Sessions“: Esc schließt sie, Enter öffnet den Treffer“ | 22-session-baum:45 | 1 | UC 2 „Die gesuchte Session öffnet sich im Vollbild und ist im Baum markiert“, Schritte 4 bis 9; kein Suchfeld im Baum: `SessionTree.test.ts:60` |
| 22b-d (übergeben von 44) „Strg+F öffnet die Suche mit „Sessions“; im Feature Backlog fokussiert es den Filter der Seite, aus der Seitenleiste die Suche“ | 22b:94 | | |
| · Strg+F im Raster, Reiter der Seitenleiste bleibt | 22b:97 | 1 | UC 2, Schritte 2 und 3 |
| · im Feature Backlog der Filter der Seite, aus der Seitenleiste die Suche | 22b:108 | 3 | `EnvironmentView.keys.test.ts:245`, `:263`; `FeatureList.test.ts:140`; Entscheidung `pages.test.ts:45` |

**Neustart (32-e):** Die Journey hat keinen Neustart. Sie lädt das Fenster neu, dann liest die Seite die Liste aus dem Hauptprozess wie ein neues Fenster; Schritt 4 prüft `recent-items.json` im Profil. Was der Hauptprozess beim Start aus der Datei liest, prüfen `tests/unit/main/environment/recent-items.test.ts:32` und `tests/unit/main/ipc/routes/recent.test.ts` mit echtem Dateisystem. Das spart einen Neustart im Budget der Stufe (wie 50 bei 41-a).

**Kein `pause` mehr:** 18-c, 18-d und 32-d warteten eine feste Zeit, um zu zeigen, dass nichts geschieht. Der Abzweig von UC 3 tippt nach dem Schließen „x“ und Esc ins Terminal und erwartet genau `x` und Esc in der Mitschrift; ein durchgerutschtes Strg+K oder Esc der Suche stünde davor.

**Was in `tests/e2e/fake/` bleibt:** `22b-session-baum-menue.e2e.mjs` behält die Fälle für 48 und 47; nur 22b-d und die Importe `innerText` und `backToGrid` sind entfernt, der Kopfkommentar bleibt (47 ändert dieselbe Datei). `18-datei-suchen`, `32-suche`, `32-suche-text`, `32b-suche-quellen` und `22-session-baum` sind gelöscht; `support/session-tree.mjs` bleibt, `support/workflow-board.mjs` nennt 32b nicht mehr.

### Rot sehen (14. Dezember 2026)

Je Journey eine andere Wirkung im Produkt zurückgenommen, mit `npm run build:e2e` gebaut, `MINIMAP_E2E_GREP='Etwas finden'` gelaufen (Lauf Rot 1), danach zwei Journeys mit einer besseren Zeile nachgeholt (Rot 2 und 3, nur Use Case 1), zuletzt `git checkout -- src` (`git status` unter `src/` leer) und neu gebaut.

| Journey | Zurückgenommen | Scheiternder Schritt |
| --- | --- | --- |
| UC 1 Die gefundene Datei steht in der Vorschau und markiert im Baum (5) | `explorer.reveal(path)` in `composables/use-open-file.ts` | 5 „Der Baum zeigt die Datei markiert, ganz zu sehen“ |
| UC 1 Aus „Datei suchen …“ im Menü gewählt, steht die Datei in der Vorschau (4, Rot 3) | `followCommands({ 'file-search': … })` in `stores/dialogs.ts` tut nichts | 2 „Datei › Datei suchen …“ |
| UC 1 Im Explorer geöffnete Dateien stehen oben … (6, Rot 2) | `api.recent.note(…)` in `stores/recent-items.ts` | 4 „Das Profil nennt README.md vor Konzept.md“ |
| UC 2 Die gesuchte Session öffnet sich im Vollbild und ist im Baum markiert (9) | `use-session-search-key.ts`: Strg+F öffnet nichts | 2 „Strg+F im Raster“ |
| UC 3 Archivierte Session, Ticket, Chat und Aktion öffnen sich … (10) | `search/sources/actions.ts`: `open` führt die Aktion nicht aus | 10 „Enter: das Feature Backlog“ |
| UC 3 Aus dem Terminal gesucht, bekommt die Session weder Strg+K noch das Esc der Suche (6) | `App.vue`: Strg+K ohne `capture` (das Terminal bekommt die Taste zuerst) | 3 „Strg+K: die Suche mit dem Feld vorn“ |
| UC 4 Die Fundstelle öffnet sich in der Vorschau an ihrer Zeile (6) | `search/sources/text.ts`: `showFile` ohne Zeile und Spalte | 6 „Die Schreibmarke steht in Zeile 4 vor „Polarlicht““ |
| UC 4 Die Nachricht öffnet sich im Chat, an ihrer Stelle (5) | `use-environment-search-sources.ts`: `openChat` ohne `messageId` | 5 „Die Nachricht hat den Fokus“ |

In Rot 1 blieben zwei Journeys grün: Ohne den Zweig für Strg+Enter in `use-file-source.ts` teilte sich die Ansicht trotzdem (eine zweite Datei teilt auch mit Enter), darum prüft der Abzweig jetzt das Menü und Strg+Enter ist Kategorie 3; und das Abschalten von `recent.note` in `use-recent-opens.ts` traf den Weg des Explorers nicht (`use-open-file.ts` zählt selbst), darum `api.recent.note` im Store.

Kategorie 2 kam nicht vor; neue Unit- oder Komponententests gibt es nicht.

### E2E-Läufe (14. Dezember 2026, Windows, Stufe fake, über die Sperre)

| Lauf | Auswahl | bestanden | übersprungen | gescheitert | Dauer |
| --- | --- | --- | --- | --- | --- |
| 1 | Etwas finden | 7 | 0 | 1 (`afterEach`: die Suche lag noch offen über der Seitenleiste; `afterEach` schließt sie jetzt) | 1,4 min |
| Rot 1 | Etwas finden, acht Zeilen zurück | 2 | 0 | 6 | 2,5 min |
| Rot 2 | Eine Datei nach ihrem Namen öffnen | 1 | 0 | 2 | 0,9 min |
| Rot 3 | Eine Datei nach ihrem Namen öffnen | 0 | 0 | 3 | 3,9 min mit Warten auf die Sperre |
| Grün | Etwas finden | 8 | 0 | 0 | 45 s |
| Rest | Session-Baum (sessions/42), was in `22b` bleibt | 2 | 0 | 0 | 28 s |
| Grün 2 | Etwas finden, nach Typprüfung, Format und dem Zeichen vor dem Esc (UC 3 Abzweig, Schritt 6) | 8 | 0 | 0 | 40 s |

Journeys neu: 8. Alte Fälle entfernt: 16 (14 eigene, dazu 22-c und 22b-d von 44). `tests/e2e/run.mjs` (Mindestzahl), `shared.mjs`, `driver.mjs` und `fixtures.mjs` unverändert; geändert sind `tests/e2e/fake/22b-session-baum-menue.e2e.mjs` (nur 22b-d und zwei Importe entfernt) und der Kopfkommentar von `tests/e2e/support/workflow-board.mjs`. `tests/e2e/timings.json` nennt die gelöschten Dateien noch (55). README-Bilder: Die eigenen Dateien machten keine.

**Für 55 (nicht geändert, gemeinsame Werkzeuge):** `scripts/lib/e2e-affected.mjs` nennt die gelöschten Dateien noch (`INBOX`: `32-suche-text`, `32b`; `EXPLORER` und `SEARCH`: `18-`, `22-`, `32-`, `32b`), die Journeys unter `jobs/10-etwas-finden/` kennt es nicht. In `tests/e2e/support/session-tree.mjs` haben `childId`, `focusIn`, `transcriptOf`, `background` und `backToGrid` keinen Nutzer mehr; die Datei bleibt, solange 47 und 48 22b brauchen.

**Offene Produktfrage:** `docs/user-flows.md` Ablauf 17, Punkt 3 liest sich, als öffne nur Cmd+Enter eine Datei daneben. Ist schon eine Datei offen, teilt auch Enter die Ansicht (`src/renderer/src/frame/main-view.ts`, `open`); das zeigte Rot 1. Entweder ist das gewollt und der Ablauf nennt es, oder Enter soll die Datei im Feld ersetzen.

- 2026-12-14, Orchestrator: gebaut in Welle 3, Prüfung am Ende. Commits 93fad9078 und 05a6fd031. Gezielt 8/8 grün, je Journey rot gesehen. Journeys +8, alte Fälle -16 (inkl. 22-c, 22b-d). Merge-Konflikt in fake/22b mit 47 aufgelöst: dort bleibt nur 22b-b (an 54). Offene Produktfrage: Enter in der Dateisuche teilt das Feld, wenn schon eine Datei offen ist; docs/user-flows.md Ablauf 17 nennt nur Cmd+Enter.

- 2026-12-14, Orchestrator, Gesamtprüfung: `npm run check` auf da3a35991 grün (885 Testdateien, 9766 Tests bestanden, 36 übersprungen; Build, Budget und fallow ohne Befund). `npm run quality:change -- --base 5c84227d1` ohne neuen Befund.
  - Voller Fake-Lauf (Windows, Bildschirm gesperrt): 123 bestanden, 1 übersprungen, 8 gescheitert, 16,9 min, Untergrenze 117 erfüllt. 7 Fehler sind die Journeys mit Zwischenablage (01 nachinstallieren, 02 beendete-nachlesen, 03 ausgabe-lesen und Strg+V, 04 datei-ansehen, 05 Zwischenablage, 11 ausgabe-der-shell): bei gesperrtem Bildschirm ist die Zwischenablage für alle Prozesse unerreichbar. 1 Fehler `04/dateien-loeschen:76` (Entf erreichte den Explorer nicht), im Lauf von Job 04 allein grün (12 bestanden, nur datei-ansehen an der Zwischenablage gescheitert): wackelig, beobachten.
  - Fehlt: ein voller Lauf bei entsperrtem Bildschirm, am besten `npm run test:e2e:parallel`; deshalb bleiben die Kriterien mit grünem `test:e2e`/GREP-Lauf offen.
  - Offene Produktfrage: Enter in der Dateisuche teilt das Feld, wenn schon eine Datei offen ist (`docs/user-flows.md` Ablauf 17 nennt nur Cmd+Enter).

- 2026-12-14, Orchestrator, Lauf bei entsperrtem Bildschirm auf 2ea36d91e: `npm run test:e2e:parallel` grün (fake in 4 Teilen: 130 bestanden, 1 übersprungen; real 4, sprache 1, englisch 1 grün; 267 s). Unter Last einmal gescheitert, einzeln grün: `jobs/03-…/session-oeffnen-und-tippen.e2e.mjs:48` „Getipptes kommt in der Session an …“ (wackelt, beobachten). Alle Journeys mit Zwischenablage grün; rot gesehen mit zurückgenommenem `api.clipboard.writeText` (TerminalPane.vue, ShellTerminal.vue) und `readPaste` (TerminalPane.vue): 03 Ausgabe kopieren (:82), 03 Strg+V (:154), 11 Ausgabe der Shell (:118) scheitern am erwarteten Schritt. `npm run check` grün (s. o.).

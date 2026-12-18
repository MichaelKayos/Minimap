---
stage: build
---

# 49: E2E Job 08 „Parallel in Worktrees arbeiten“ als Journeys

**Früher:** `technik/213`

**What to build:** Die Fälle aus 23-worktrees, 24-board-worktrees, 25-worktree-aufraeumen unter `tests/e2e/fake/` werden zu Journeys in `tests/e2e/jobs/08-parallel-in-worktrees-arbeiten/`, nach unten verschoben oder gestrichen.

**Type:** task

**Blocked by:** 42

**Status:** ready-for-agent

Strategie: `docs/e2e-teststrategie.md`. Rezept: `docs/howto/e2e-journey.md`. Plan: `.scratch/testing/specs/e2e-journeys.md`. Job-Story und Spalte „heute“: Job-Katalog der Strategie, Job 08. Eigene Dateien: 23-worktrees, 24-board-worktrees, 25-worktree-aufraeumen.

## Abnahmekriterien

- [x] `tests/e2e/jobs/08-parallel-in-worktrees-arbeiten/job.md` enthält die Job-Story, die Use Cases mit Auslöser und Ergebnis und je Use Case die Titel seiner Journeys.
- [x] Unter `## Comments` steht die Bestandstabelle: jeder Fall der eigenen Dateien → 1 (Journey), 2 (nach unten) oder 3 (streichen) → Ziel. Fälle, die zu einem anderen Job gehören, liegen als Journey in dessen Ordner, wenn es ihn schon gibt; sonst bleiben sie unter `tests/e2e/fake/` stehen, und der Kommentar im Ticket dieses Jobs nennt sie als seine Fälle.
- [x] Jeder Use Case hat eine Journey für den Hauptweg, höchstens drei Abzweige über eine andere Grenze, jede Journey höchstens zwölf Schritte mit je einem `expect`.
- [x] Für jeden Fall der Kategorie 2 gibt es den Unit- oder Komponententest unter dem Pfad aus der Tabelle.
- [x] Für jede Journey ist „Rot sehen“ (Schritt 7 des Rezepts) gemacht; der scheiternde Schritt steht in der Tabelle.
- [x] Die eigenen Fälle unter `tests/e2e/fake/` sind gelöscht, auch solche, die andere Tickets unter `## Comments` an dieses übergeben haben. `minimumPassed.fake` in `tests/e2e/run.mjs` ist eine Untergrenze mit Puffer: die Zahl der im Lauf bestandenen Fälle und Journeys, abgerundet auf 90 %, damit plattformabhängig übersprungene Fälle und ungleiche Shards nicht scheitern.
- [x] Ändert das Ticket `tests/e2e/support/shared.mjs`, `tests/e2e/support/driver.mjs`, `tests/e2e/fixtures/fixtures.mjs` oder `tests/e2e/run.mjs`, steht das unter `## Comments`; solche Tickets werden nacheinander gemergt.
- [ ] `MINIMAP_E2E_GREP='Parallel in Worktrees arbeiten' npm run test:e2e -- --stage=fake` und `npm run check` laufen grün.

## Comments

### Übergabe von 45 (14. Dezember 2026)

Ein Fall aus `tests/e2e/fake/05-raster-und-terminal.e2e.mjs` gehört zu Job 08 (der Branch, auf dem die Umgebung steht, folgt einem Wechsel über den Dateiwächter), übergeben von 45. Die Datei enthält nur noch ihn:

- „zeigt den Git-Branch in der Statusleiste und folgt einem Wechsel“, `05-raster-und-terminal.e2e.mjs:10` (vorher `:34`)

Ist er eingeordnet, fällt die Datei weg.

### Bestandstabelle (14. Dezember 2026)

Kategorien: **1** Schritt einer Journey; **2** nach unten, Test neu geschrieben (vor dem Löschen); **3** gestrichen, eine Journey oder ein bestehender Test prüft dasselbe (Datei:Zeile selbst nachgesehen). Use Cases und Journeys: `tests/e2e/jobs/08-parallel-in-worktrees-arbeiten/job.md`. Zusammengesetzte Fälle als Teilzeilen. Alle 16 Fälle gehören zu Job 08; nichts bleibt unter `tests/e2e/fake/`, kein Fall geht an einen anderen Job.

**`23-worktrees.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 23-a „zeigt den Worktree auf der Kachel und Zustand und Branch in der Kopfzeile“ | 23:108 | | |
| · Kachel nennt `karte-12` | 23:113 | 1 | UC 2 „Kachel, Reiter, Ansicht und Kopf der Session nennen den Worktree …“, Schritt 1 |
| · Name direkt nach dem Status, Fußzeile ohne Worktree | 23:115 | 3 | `tests/unit/renderer/src/components/sessions/SessionTile.test.ts:41` (Reihenfolge in `.facts`, Fußzeile ohne Worktree ab Zeile 55) |
| · Kopfzeile: Name, „2 Commits voraus“ | 23:120 | 1 | UC 2, Schritt 8 |
| · Kopfzeile: Branch | 23:122 | 3 | `tests/unit/renderer/src/components/sessions/SessionHeader.test.ts:62`, `:82` |
| 23-b „öffnet aus dem Reiter „Worktrees“ die Ansicht des Worktrees und seine Session“ | 23:125 | 1 | UC 2, Schritte 2, 3, 6, 7 („1 Worktree“ als Zahl: `WorktreeList.test.ts:77`) |
| 23-c „der Worktree im Kopf der Session führt in seine Ansicht, „Alle Sessions“ zurück“ | 23:147 | 1 | UC 2, Schritte 9 und 10 (Pfad im Kopf: `EnvironmentView.worktrees.test.ts:259`) |
| 23-d „die Ansicht des Worktrees zeigt Commits, geänderte und offene Dateien“ | 23:159 | | |
| · Commit „Karte: erste Fassung“, geänderte Datei | 23:195 | 1 | UC 2, Schritte 4 und 5 |
| · Kurz-Hash, Wort „geändert“, „Keine Änderungen“ | 23:196 | 3 | `tests/unit/renderer/src/components/sessions/WorktreeDetails.test.ts:80`, `:104` |
| · Kopf: Commit, „1 Commit zurück“, Ordner | 23:201 | 3 | `WorktreeDetails.test.ts:170`; Zahl zurück: `tests/unit/main/git/worktree-watch.behind.test.ts:55` |
| 23-e „„Zusammenführen …“ startet die Vorlage „Worktree zusammenführen“ im Worktree“ | 23:207 | 1 | UC 3 „Eine Session mit der Vorlage „Worktree zusammenführen“ arbeitet im Worktree, neben der laufenden“ (Vorlage vorgewählt und gefüllt: `WorktreeMergePicker.test.ts:29`; kein „merge nicht selbst“: UC 3, Schritt 4; Rückfrage ohne „Neuen Worktree“ nach „Zusammenführen …“ (`offersNew: false`): `tests/unit/renderer/src/stores/worktrees.test.ts:284`; der Fokus auf der gewählten Vorlage wird nicht mehr geprüft) |
| 23-f „„Neue Session“ in einem Worktree mit laufender Session fragt erst“ | 23:254 | | |
| · Rückfrage mit Session und Worktree | 23:265 | 3 | `tests/unit/renderer/src/components/frame/EnvironmentView.worktrees.test.ts:299`; dieselben Grenzen wie UC 3, Schritt 5 |
| · „Zur Session wechseln“ öffnet die laufende, startet nichts | 23:267 | 2 neu | `tests/unit/renderer/src/stores/worktrees.test.ts:220` „„Zur Session wechseln“ öffnet die laufende Session im Worktree und startet keine“ (`answerBusy('open')` hatte keinen Test) |
| 23-g „startet eine Session in einem neuen Worktree und zeigt ihn auf der Kachel“ | 23:272 | 1 | UC 1 „Die Session arbeitet in einem neuen Worktree neben dem Ordner, und ihre Kachel nennt ihn“, Schritte 1–3, 5, 7 |
| 23-h „hängt mit einem Worktree den Absatz für den Agenten sichtbar an den Auftrag“ | 23:334 | | |
| · Absatz am Auftrag | 23:364 | 1 | UC 1, Schritt 4 |
| · „Keiner“ nimmt ihn wieder weg | 23:368 | 3 | `tests/unit/renderer/src/components/dialogs/NewSessionDialog.worktrees.test.ts:210` |
| 23-i „ein gescheiterter Schritt der Vorbereitung: Ausgabe, „Trotzdem starten“, der Worktree bleibt“ | 23:372 | 1 | UC 1, Abzweig „Ein gescheiterter Befehl der Vorbereitung zeigt seine Ausgabe, und die Session startet trotzdem im Worktree“ („Nichts zu kopieren“: `tests/unit/main/git/prepare-worktree.test.ts:145`; „Abbrechen“ daneben, Ausgabe aufgeklappt: `StartSteps.test.ts:216`) |
| 23-j „Befehle aus dem Repo laufen erst nach Zustimmung; „Ohne Vorbereitung starten“ startet ohne sie (Q34)“ | 23:417 | 3 | Frage vor den Befehlen: UC 1 Abzweig, Schritt 3, und `prepare-worktree.test.ts:225`; Knöpfe: `StartSteps.test.ts:234`; Herkunft `.minimap/worktree.json`: `StartSteps.cancel.test.ts:89`; „Ohne Vorbereitung starten“: `tests/unit/renderer/src/stores/new-session.worktrees.test.ts:168` |
| 23-k „der Schalter „Worktree“ an der Karte startet ohne Dialog in einem neuen Worktree“ | 23:451 | 3 | Vertrauen im Terminal des Starts im neuen Worktree: UC 1, Schritt 6; Schalter: `tests/unit/renderer/src/components/sessions/NewSessionCard.test.ts:85`; Start ohne Dialog: `worktrees.test.ts:232` |

**`24-board-worktrees.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 24-a „zeigt die Fassung aus dem Worktree, schreibt dorthin und gilt nach dem Aufräumen wieder dem Hauptordner“ | 24:71 | | |
| · Fassung und Hinweis aus dem Worktree, neues Ticket ebenso, das übrige ohne | 24:79 | 1 | UC 4 „Abhaken schreibt in die Fassung aus dem Worktree, und „Als Datei öffnen“ zeigt sie nur lesend“, Schritte 1–3 |
| · Tooltip „im Worktree alpha-02“ | 24:81 | 3 | `tests/unit/renderer/src/components/workflow/WorkflowBoard.ssr.test.ts:219` |
| · Abhaken schreibt in den Worktree, Hauptordner bleibt | 24:88 | 1 | UC 4, Schritte 5 und 6 |
| · nach dem Aufräumen gilt der Hauptordner | 24:96 | 1 | UC 4, Abzweig „Ist der Worktree aufgeräumt, zeigt das Board wieder die Tickets des Hauptordners“ |
| 24-b „Ticket-Details nennen den Worktree; „Datei öffnen“ zeigt die Kopie nur lesend in der Vorschau“ | 24:103 | 1 | UC 4, Schritte 4, 7–9 (Kopf der Vorschau: `TicketCopyPreview.test.ts:54`) |

**`25-worktree-aufraeumen.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 25-a „räumt einen zusammengeführten Worktree nach der Rückfrage auf“ | 25:115 | 1 | UC 5 „Nach der Rückfrage sind Worktree und Ordner weg“ (Fokus auf „Abbrechen“: `WorktreeCleanUpDialog.test.ts:96`; „Geht verloren“: `:81`) |
| 25-b „erkennt einen Squash-Merge und räumt ihn samt Branch auf“ | 25:145 | 3 | dieselben Grenzen wie UC 5; Erkennen: `tests/unit/main/git/worktree-watch.squash.test.ts:15`, `tests/unit/shared/git/worktree-squash.test.ts:11`; Löschen mit `update-ref`: `tests/unit/main/git/squash-branch.test.ts:30` |

**`05-raster-und-terminal.e2e.mjs`** (übergeben von 45)

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 05-a „zeigt den Git-Branch in der Statusleiste und folgt einem Wechsel“ | 05:10 | 1 | UC 2, Abzweig „Die Statusleiste nennt den Branch des Ordners und folgt einem Wechsel“ (Tooltip „Branch: …“: `tests/unit/renderer/src/components/frame/EnvironmentView.test.ts:39`; Wechsel, detached HEAD und Zurück: `tests/unit/main/git/branch-watch.test.ts:60`) |

**Entscheidungen:** 24-board-worktrees bleibt in Job 08 (Katalog): Es geht darum, was ein Agent im Worktree geändert hat, nicht ums Planen. Der Schalter an der Karte (23-k) ist kein eigener Abzweig mehr, weil die Journey des Hauptwegs jetzt mit einem Auftrag samt Absatz startet und dabei dieselbe Grenze (Vertrauen im Terminal des Starts, im neuen Worktree) überquert; der Schalter selbst ist Bedienung einer Ansicht. Squash (25-b) überquert dieselben Grenzen wie der gewöhnliche Merge. Der letzte Schritt der Start-Journeys prüft den Startordner der Session in `agents.json`, den das Ersatzteil von `claude --bg` aus seinem Arbeitsordner schreibt.

**README-Bilder:** Die vier Dateien machten keine; nichts nachzuziehen.

### Rot sehen (14. Dezember 2026)

Je Journey eine Wirkung im Produkt zurückgenommen, `npm run build:e2e`, Lauf mit `MINIMAP_E2E_GREP`, danach `src/` zurückgesetzt (`git status` unter `src/` leer) und neu gebaut. Zwei Läufe: Im ersten brach das Zurücknehmen der Meldung geänderter Worktrees (`worktree-watch.ts`, `viewListeners`) schon das Öffnen des Boards in beiden Journeys von UC 4; der zweite Lauf nahm für sie andere Wirkungen zurück.

| Journey | Zurückgenommen | Scheiternder Schritt |
| --- | --- | --- |
| UC 1 „Die Session arbeitet in einem neuen Worktree neben dem Ordner, und ihre Kachel nennt ihn“ (8) | `input.prompt = placed.text` in `composables/use-new-session-worktree.ts` | 4 „Der Auftrag sagt dem Agenten, wo er arbeitet“ |
| UC 1 Abzweig „Ein gescheiterter Befehl der Vorbereitung …“ (7) | Ausgabe an die Seite (`reportSessionProgress` … `output`) in `main/ipc/routes/new-session.ts` | 5 „Die Ausgabe des Befehls steht aufgeklappt da“ |
| UC 2 „Kachel, Reiter, Ansicht und Kopf der Session nennen den Worktree …“ (10) | `git log` der Commits in `adapters/git-cli/git-cli.ts` | 4 „Die Ansicht nennt seine Commits“ |
| UC 2 Abzweig „Die Statusleiste nennt den Branch des Ordners …“ (3) | `publish(… git.branch …)` in `main/git/branch-watch.ts` | 2 „Von außen auf den Branch codex/anzeige wechseln“ |
| UC 3 „Eine Session mit der Vorlage „Worktree zusammenführen“ arbeitet im Worktree …“ (8) | Rückfrage `busyQuestion` in `stores/worktrees.ts` | 5 „„Session starten““ |
| UC 4 „Abhaken schreibt in die Fassung aus dem Worktree …“ (9) | `ticketCopy(…)` in `main/workflow/write-ticket.ts` (schreibt in den Hauptordner) | 5 „Kriterium „a“ abhaken“ (zweiter Lauf) |
| UC 4 Abzweig „Ist der Worktree aufgeräumt, …“ (3) | Abstand des Beobachters (`ms: checkMs`) in `main/git/worktree-watch.ts` auf 10 min | 2 „Git nennt den Worktree nicht mehr“ (zweiter Lauf) |
| UC 5 „Nach der Rückfrage sind Worktree und Ordner weg“ (7) | Argument `remove` von `git worktree remove` in `git-cli.ts` | 5 „„Aufräumen“ bestätigen“ |

Der neue Test der Kategorie 2 (`worktrees.test.ts:220`) war rot, als `openSession` in `answerBusy` auskommentiert war, danach grün.

Gemeinsame Dateien: keine geändert (`shared.mjs`, `driver.mjs`, `fixtures.mjs`, `run.mjs` unverändert). `minimumPassed.fake` setzt der Orchestrator nach dem Merge: 8 Journeys neu, 16 alte Fälle entfernt. `tests/e2e/timings.json` und `scripts/lib/e2e-affected.mjs` nennen die gelöschten Dateinamen noch (wie bei den anderen Jobs, für 55).

### E2E-Läufe (14. Dezember 2026, Windows)

- Vorher, alte Fälle (`--files=05-raster,23-worktrees,24-board,25-worktree-aufraeumen`): 16 bestanden, 0 übersprungen, 0 gescheitert, 1,3 min.
- `MINIMAP_E2E_GREP='Parallel in Worktrees arbeiten' node tests/e2e/run.mjs --stage=fake`, nach dem Zurücksetzen von `src/` neu gebaut: 8 bestanden, 0 übersprungen, 0 gescheitert, 1,1 min, alle Journeys nacheinander in einem Profil.
- Zwischenläufe beim Schreiben (Namen und Reihenfolge der Schritte nachgezogen): 5 bestanden / 3 gescheitert (2,1 min), 6 / 2 (2,1 min), 8 / 0 (1,1 min).
- Rot: 8 von 8 gescheitert (erster Lauf), 2 von 2 (zweiter Lauf, nur UC 4), je am Schritt aus der Tabelle oben.
- Nach dem Nachschärfen (Knopf „Neue Session“ per Anfang des Namens, Board-Ansicht und „Nur offene“ in Use Case 4 je Journey gesetzt, Aufräumen der Worktrees zuletzt, Prompt der Zusammenführung ohne Absatz): 8 bestanden, 0 übersprungen, 0 gescheitert, 1,0 min.

**Offen für 55:** `tests/unit/scripts/e2e-affected.test.ts` scheitert schon vor diesem Ticket (04b, 04c, 08 gelöscht von 46 und testing/48); mit den gelöschten Worktree-Dateien kommt der Fall „nimmt beim Bereich den längsten passenden Pfad“ dazu. `scripts/lib/e2e-affected.mjs` ordnet Worktree-Quellen bis dahin keiner Spec mehr zu (`--affected` fährt für sie nichts).

- 2026-12-14, Orchestrator: gebaut in Welle 3, Prüfung am Ende. Commits e6804a2f6 bis 7e1faebe1. Gezielt 8/8 grün, je Journey rot gesehen. Journeys +8, alte Fälle -16 (fake/05, 23, 24, 25-worktree gelöscht). tests/unit/scripts/e2e-affected.test.ts ist seit den Löschungen von 210, 212 und 213 rot (4 von 18); geht an 54 (--affected kennt jobs/ nicht).

- 2026-12-14, Orchestrator, Gesamtprüfung: `npm run check` auf da3a35991 grün (885 Testdateien, 9766 Tests bestanden, 36 übersprungen; Build, Budget und fallow ohne Befund). `npm run quality:change -- --base 5c84227d1` ohne neuen Befund.
  - Voller Fake-Lauf (Windows, Bildschirm gesperrt): 123 bestanden, 1 übersprungen, 8 gescheitert, 16,9 min, Untergrenze 117 erfüllt. 7 Fehler sind die Journeys mit Zwischenablage (01 nachinstallieren, 02 beendete-nachlesen, 03 ausgabe-lesen und Strg+V, 04 datei-ansehen, 05 Zwischenablage, 11 ausgabe-der-shell): bei gesperrtem Bildschirm ist die Zwischenablage für alle Prozesse unerreichbar. 1 Fehler `04/dateien-loeschen:76` (Entf erreichte den Explorer nicht), im Lauf von Job 04 allein grün (12 bestanden, nur datei-ansehen an der Zwischenablage gescheitert): wackelig, beobachten.
  - Fehlt: ein voller Lauf bei entsperrtem Bildschirm, am besten `npm run test:e2e:parallel`; deshalb bleiben die Kriterien mit grünem `test:e2e`/GREP-Lauf offen.

- 2026-12-14, Orchestrator, Lauf bei entsperrtem Bildschirm auf 2ea36d91e: `npm run test:e2e:parallel` grün (fake in 4 Teilen: 130 bestanden, 1 übersprungen; real 4, sprache 1, englisch 1 grün; 267 s). Unter Last einmal gescheitert, einzeln grün: `jobs/03-…/session-oeffnen-und-tippen.e2e.mjs:48` „Getipptes kommt in der Session an …“ (wackelt, beobachten). Alle Journeys mit Zwischenablage grün; rot gesehen mit zurückgenommenem `api.clipboard.writeText` (TerminalPane.vue, ShellTerminal.vue) und `readPaste` (TerminalPane.vue): 03 Ausgabe kopieren (:82), 03 Strg+V (:154), 11 Ausgabe der Shell (:118) scheitern am erwarteten Schritt. `npm run check` grün (s. o.).

- 2026-12-14, Orchestrator: Nach dem Merge von origin/main (5791be685) ist der Job im vollen Lauf rot (Rückfrage zu parallelen Schreibern, Strg+Umschalt+R, Markdown-Vorschau u. a. aus main). Zurück in die Bauspalte, Kriterium „E2E grün“ wieder offen; Nachzug in 58.

- 2026-12-15, Orchestrator, Stand 24ac7fdac (main gemergt, testing/56–58 gemergt): `npm run test:e2e:parallel` grün ohne Wiederholung (fake 139 bestanden, 1 übersprungen; real 31, sprache 1, englisch 1; 466 s). `quality:change -- --base origin/main` ohne Befund. `npm run check`: Tests grün (13423), scheitert nur in `fallow health` an `src/renderer/src/components/frame/EnvironmentView.vue:224` (Template, kognitiv 16), Datei gegenüber origin/main unverändert, also aus main. Darum bleibt das Kriterium mit `npm run check` offen.

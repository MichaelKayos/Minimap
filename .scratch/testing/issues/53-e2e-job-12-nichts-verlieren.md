---
stage: build
---

# 53: E2E Job 12 „Nichts verlieren“ als Journeys

**Früher:** `technik/217`

**What to build:** Die Fälle aus 06-rueckfragen, 24-absturzberichte unter `tests/e2e/fake/` werden zu Journeys in `tests/e2e/jobs/12-nichts-verlieren/`, nach unten verschoben oder gestrichen.

**Type:** task

**Blocked by:** 42

**Status:** ready-for-agent

Strategie: `docs/e2e-teststrategie.md`. Rezept: `docs/howto/e2e-journey.md`. Plan: `.scratch/testing/specs/e2e-journeys.md`. Job-Story und Spalte „heute“: Job-Katalog der Strategie, Job 12. Eigene Dateien: 06-rueckfragen, 24-absturzberichte.

## Abnahmekriterien

- [x] `tests/e2e/jobs/12-nichts-verlieren/job.md` enthält die Job-Story, die Use Cases mit Auslöser und Ergebnis und je Use Case die Titel seiner Journeys.
- [x] Unter `## Comments` steht die Bestandstabelle: jeder Fall der eigenen Dateien → 1 (Journey), 2 (nach unten) oder 3 (streichen) → Ziel. Fälle, die zu einem anderen Job gehören, liegen als Journey in dessen Ordner, wenn es ihn schon gibt; sonst bleiben sie unter `tests/e2e/fake/` stehen, und der Kommentar im Ticket dieses Jobs nennt sie als seine Fälle.
- [x] Jeder Use Case hat eine Journey für den Hauptweg, höchstens drei Abzweige über eine andere Grenze, jede Journey höchstens zwölf Schritte mit je einem `expect`.
- [x] Für jeden Fall der Kategorie 2 gibt es den Unit- oder Komponententest unter dem Pfad aus der Tabelle.
- [x] Für jede Journey ist „Rot sehen“ (Schritt 7 des Rezepts) gemacht; der scheiternde Schritt steht in der Tabelle.
- [x] Die eigenen Fälle unter `tests/e2e/fake/` sind gelöscht, auch solche, die andere Tickets unter `## Comments` an dieses übergeben haben. `minimumPassed.fake` in `tests/e2e/run.mjs` ist eine Untergrenze mit Puffer: die Zahl der im Lauf bestandenen Fälle und Journeys, abgerundet auf 90 %, damit plattformabhängig übersprungene Fälle und ungleiche Shards nicht scheitern.
- [x] Ändert das Ticket `tests/e2e/support/shared.mjs`, `tests/e2e/support/driver.mjs`, `tests/e2e/fixtures/fixtures.mjs` oder `tests/e2e/run.mjs`, steht das unter `## Comments`; solche Tickets werden nacheinander gemergt.
- [ ] `MINIMAP_E2E_GREP='Nichts verlieren' npm run test:e2e -- --stage=fake` und `npm run check` laufen grün.

## Comments

### Übergabe von 44 (14. Dezember 2026)

Ein Fall aus `tests/e2e/fake/02-umgebung-und-sessions.e2e.mjs` gehört zu Job 12 (Rückfrage beim Beenden der App mit laufender Session), übergeben von 44:

- „schließt mit Esc nur die Rückfrage zum Beenden, die Leseansicht bleibt (app-rahmen/34)“, `02-umgebung-und-sessions.e2e.mjs:61`

Die Datei enthält daneben nur noch einen Fall für 46; sind beide eingeordnet, fällt sie weg.
- 2026-12-14, Übergabe von 46: Zwei Fälle aus `tests/e2e/fake/11-datei-bearbeiten.e2e.mjs` gehören zu Job 12 „Nichts verlieren“ (ungespeicherte Änderungen beim Schließen und Wechseln), nicht zu Job 04. Sie bleiben in der Datei stehen, bis dieses Ticket sie übernimmt; die Datei enthält nur noch sie und ihre Hilfen.
  - „fragt beim Wechseln der Umgebung, bevor das alte Fenster sich schließt“, `11-datei-bearbeiten.e2e.mjs:69` (vorher 11:281)
  - „fragt beim Schließen des Fensters und beim Beenden der App“, `11-datei-bearbeiten.e2e.mjs:98` (vorher 11:310)

### Bestandstabelle (14. Dezember 2026)

Kategorien: **1** Schritt einer Journey; **2** gehört nach unten, Test neu geschrieben (vor dem Löschen, je einmal rot gesehen); **3** gestrichen, ein bestehender Test oder eine Journey prüft dasselbe (Datei:Zeile selbst nachgesehen). Use Cases und Journeys: `tests/e2e/jobs/12-nichts-verlieren/job.md`. Fälle zusammengesetzter `test(…)` stehen als Teilzeilen.

**`06-rueckfragen.e2e.mjs`** (gelöscht)

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 06-a „erklärt jede Berechtigung im Dialog und zeigt die gemerkte Wahl auf der Karte“ | 06:23 | | Job 03 „Neue Session starten“; keine Grenze, die nicht unten geprüft ist, darum keine Journey dort |
| · sieben Berechtigungen, Erklärung mit Wert für `claude` | 06:30 | 3 | `tests/unit/renderer/src/components/dialogs/NewSessionDialog.test.ts:26` |
| · Modelle beim Namen (Opus, Sonnet) | 06:47 | 3 | `tests/unit/renderer/src/sessions/new-session-options.test.ts:22` |
| · Bild `16-neue-session-de` (`assetShot`) | 06:50 | 3 | Ticketbild, kein README-Bild; entfällt |
| · Start mit Opus und plan: Wahl gemerkt | 06:51 | 3 | `tests/unit/main/sessions/new-session-choices.test.ts:79`; Start aus dem Dialog: Journey Job 03 UC 1 |
| · Karte zeigt `opus · plan`, „Zurücksetzen“ nimmt es weg | 06:59 | 2 neu | `tests/unit/renderer/src/components/sessions/NewSessionCard.test.ts`, describe „gemerkte Wahl“: „zeigt die gemerkte Wahl kurz unter „Neue Session“ …“ |
| · „Zurücksetzen“ nur bei abweichender Wahl, vergisst sie | 06:62 | 3 | `NewSessionDialog.test.ts:56`; `new-session-choices.test.ts:133` |
| 06-b „zeigt ein gescheitertes Beenden als Hinweis im Fenster, ohne Dialog des Systems“ | 06:125 | anderer Job, 1 | Job 03, neuer UC 9 „Wenn das Beenden scheitert“, Journey „Der Grund von Claude Code steht als Hinweis im Fenster, die Session läuft weiter“ (`tests/e2e/jobs/03-mit-einer-session-arbeiten/wenn-das-beenden-scheitert.e2e.mjs`): Der Fehler kommt über eine Grenze (`claude stop` mit Code 1), der Hinweis über IPC; den Weg vom Hauptprozess bis in den Stapel prüft kein Unit-Test durchgehend (`stop-from-window.test.ts:216` ersetzt `showNotice`) |
| · Darstellung im Stapel, „Schließen“ | 06:133 | 2 neu | zusätzlich `tests/unit/renderer/src/components/frame/OperationStack.test.ts`: „zeigt ein gescheitertes Beenden mit der Ausgabe von claude; „Schließen“ …“ |
| 06-c „setzt eine eben beendete Session über „Fortsetzen“ im Hinweis fort“ | 06:144 | | |
| · ■ auf der Kachel, „Session beendet“ | 06:148 | 1 | UC 3 „„Fortsetzen“ im Hinweis hängt die eben beendete Session wieder an“, Schritt 2 |
| · Hinweis bleibt unter der Maus über 5 s (`pause(5600)`) | 06:153 | 2 neu | `OperationStack.test.ts`: „hält „Session beendet“ mit „Fortsetzen“, solange die Maus darauf liegt …“; Logik: `tests/unit/renderer/src/stores/notices.test.ts:50` |
| · „Fortsetzen“: neues `attach` | 06:156 | 1 | UC 3, Schritte 3 bis 5 |
| 06-d „öffnet die Rückfrage „Beenden“ mit Fokus auf „Abbrechen“; Enter beendet nicht“ (nur Windows) | 06:173 | 3 | `tests/unit/renderer/src/components/dialogs/ConfirmDialog.test.ts:33` (Fokus auf „Abbrechen“, rot, `Esc`); Abbrechen lässt laufen: `tests/unit/main/quit/stop.test.ts:186`; Rückfrage im Fenster und „Abbrechen“: Journey Job 03 UC 7, Schritte 3 und 4 |

**`24-absturzberichte.e2e.mjs`** (bleibt)

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 24-a „legt nach einem Absturz des Hauptprozesses einen Bericht in der Ablage von Crashpad ab“ | 24:29 | anderer Job | Eigenschaft ohne Auslöser durch den Nutzer (`host.process.crashMain()`), 54 (Übergabe dort); bleibt in `fake/24` |

**Übergeben von 44 und 46**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 02-d „schließt mit Esc nur die Rückfrage zum Beenden, die Leseansicht bleibt (app-rahmen/34)“ | 02:61 | 1 | UC 2 „Esc schließt nur die Rückfrage; App, Leseansicht und Session bleiben“ |
| 11-f „fragt beim Wechseln der Umgebung, bevor das alte Fenster sich schließt“ | 11:69 | 1 | UC 1, Abzweig „Beim Wechseln der Umgebung fragt das alte Fenster; „Verwerfen“ schließt es, die Datei bleibt“ |
| 11-g „fragt beim Schließen des Fensters und beim Beenden der App“ | 11:98 | 1 | UC 1 „Die Rückfrage hält Fenster und App offen; „Verwerfen“ schließt, die Datei bleibt, wie sie war“ |

**Entscheidungen**

- 06-a, 06-b und 06-d gehören nach der Job-Story zu Job 03 (Session starten, beenden), nicht zu „Nichts verlieren“. 06-a und 06-d prüfen über die Journeys von Job 03 hinaus nur Darstellung oder Zustand ohne eigene Grenze; darum nach unten. 06-b ist ein Fehler, der selbst über eine Grenze kommt (`claude stop` scheitert, der Hinweis kommt vom Hauptprozess); darum eine Journey in Job 03 als neuer Use Case 9 (neue Datei, Use Case in `jobs/03-…/job.md` angehängt; 45 ist nicht in dieser Parallelgruppe).
- 06-c bleibt in Job 12: „Fortsetzen“ gleich nach dem Beenden holt laufende Arbeit zurück, die man versehentlich beendet hat.
- 11-g endete unter Windows ohne Prüfung an der Grenze (die App endet mit dem letzten Fenster). Die Journey öffnet darum vor „Verwerfen“ die Startseite als zweites Fenster und prüft auf allen Systemen Zahl der Fenster und Datei auf der Platte.
- Ein wirkliches Beenden der App mit „Im Hintergrund weiterlaufen lassen“ prüft keine Journey; es bräuchte einen Neustart der App und war auch vorher kein E2E-Fall (unten: `tests/unit/main/quit/quit-question.test.ts`).

**Was in `tests/e2e/fake/` stehen bleibt:** `24-absturzberichte.e2e.mjs` unverändert (54); `02-umgebung-und-sessions.e2e.mjs` nur noch 02-b (Job 04, 46 bzw. 218), ohne die Hilfen für 02-d. Gelöscht: `06-rueckfragen.e2e.mjs`, `11-datei-bearbeiten.e2e.mjs`.

### Rot sehen (14. Dezember 2026, Windows)

Je Journey eine Wirkung im Produkt kurz zurückgenommen, `npm run build:e2e`, `MINIMAP_E2E_GREP='Nichts verlieren'` gelaufen, danach `src/` zurückgesetzt (`git status` unter `src/` leer).

| Journey | Zurückgenommen | Scheiternder Schritt |
| --- | --- | --- |
| UC 1 „Die Rückfrage hält Fenster und App offen; „Verwerfen“ schließt, die Datei bleibt, wie sie war“ (9 Schritte) | `leave.askToLeave` in `noUnsavedChanges`, `src/main/quit/quit.ts` | 5 „Minimap beenden: die Rückfrage“ |
| UC 1 Abzweig „Beim Wechseln der Umgebung fragt das alte Fenster …“ (7) | Rückfrage im `close` des Fensters übersprungen, wenn es der Wechsel schließt (`shellsAsked`), `src/main/windows/windows.ts` | 3 „Datei › Ordner öffnen …, andere-umgebung: das neue Fenster ist da, das alte fragt“ |
| UC 2 „Esc schließt nur die Rückfrage; App, Leseansicht und Session bleiben“ (6) | Esc antwortet `keep` statt `cancel` (`@close` in `QuitQuestionDialog.vue`) | 4 „Esc: die Rückfrage ist weg“ (die App endet) |
| UC 3 „„Fortsetzen“ im Hinweis hängt die eben beendete Session wieder an“ (5) | `terminals.resume` in `undoStop`, `stores/session-menu.ts` | 5 „Das Terminal der fortgesetzten Session hängt wieder an (PTY)“ |
| Job 03 UC 9 „Der Grund von Claude Code steht als Hinweis im Fenster, die Session läuft weiter“ (6) | `notices.showNotice` in `composables/use-environment-followers.ts` | 2 „■ auf der Kachel: der Hinweis nennt die Session“ |

Ein erster Versuch für UC 2 (`defaultPrevented` in `preview/escape.ts` übergangen) ließ die Journey grün: Die Rückfrage nimmt Esc schon über den Stapel der Overlays, bevor die Leseansicht es sieht. Die beiden neuen Komponententests waren mit zurückgenommener Wirkung rot (`choiceSummary` in `NewSessionCard.vue`; `.notice-detail` und `@mouseenter` in `OperationStack.vue`).

Gemeinsame Dateien (`shared.mjs`, `driver.mjs`, `fixtures.mjs`, `run.mjs`) bleiben unverändert.

### E2E-Läufe (14. Dezember 2026, Windows)

- `MINIMAP_E2E_GREP='Nichts verlieren' node tests/e2e/run.mjs --stage=fake`: 4 bestanden, 0 übersprungen, 0 gescheitert, 40 s, alle Journeys nacheinander in einem Profil (erster grüner Lauf vor „Rot sehen“: 4/0/0, 38 s).
- Nach dem Ersetzen des Eintrags `…0002` in `agents.json` (statt ihn doppelt anzuhängen) noch einmal: 4 bestanden, 0 übersprungen, 0 gescheitert, 38 s; die Meldung `Keine kurze ID für …0002` im Protokoll des Hauptprozesses ist weg.
- Job 03 UC 9 (`MINIMAP_E2E_GREP='Wenn das Beenden scheitert'`): 1 bestanden, 15 s.
- Verbleibender Fall in `fake/02` (`MINIMAP_E2E_GREP='schmalen Explorer'`): 1 bestanden, 15 s.
- Journeys neu: 5 (4 in Job 12, 1 in Job 03). Alte Fälle entfernt: 7 (06-a bis 06-d, 02-d, 11-f, 11-g). `minimumPassed.fake` setzt der Orchestrator nach dem Merge.

- 2026-12-14, Orchestrator: gebaut in Welle 3, Prüfung am Ende. Commits 8377a5d53 bis 9c66161d8. Gezielt 5/5 grün (4 in Job 12, 1 in Job 03), je Journey rot gesehen. Journeys +5, alte Fälle -7; 24-a an 54. Das Ticketbild 16-neue-session-de (assetShot) entsteht nicht mehr.

- 2026-12-14, Orchestrator, Gesamtprüfung: `npm run check` auf da3a35991 grün (885 Testdateien, 9766 Tests bestanden, 36 übersprungen; Build, Budget und fallow ohne Befund). `npm run quality:change -- --base 5c84227d1` ohne neuen Befund.
  - Voller Fake-Lauf (Windows, Bildschirm gesperrt): 123 bestanden, 1 übersprungen, 8 gescheitert, 16,9 min, Untergrenze 117 erfüllt. 7 Fehler sind die Journeys mit Zwischenablage (01 nachinstallieren, 02 beendete-nachlesen, 03 ausgabe-lesen und Strg+V, 04 datei-ansehen, 05 Zwischenablage, 11 ausgabe-der-shell): bei gesperrtem Bildschirm ist die Zwischenablage für alle Prozesse unerreichbar. 1 Fehler `04/dateien-loeschen:76` (Entf erreichte den Explorer nicht), im Lauf von Job 04 allein grün (12 bestanden, nur datei-ansehen an der Zwischenablage gescheitert): wackelig, beobachten.
  - Fehlt: ein voller Lauf bei entsperrtem Bildschirm, am besten `npm run test:e2e:parallel`; deshalb bleiben die Kriterien mit grünem `test:e2e`/GREP-Lauf offen.

- 2026-12-14, Orchestrator, Lauf bei entsperrtem Bildschirm auf 2ea36d91e: `npm run test:e2e:parallel` grün (fake in 4 Teilen: 130 bestanden, 1 übersprungen; real 4, sprache 1, englisch 1 grün; 267 s). Unter Last einmal gescheitert, einzeln grün: `jobs/03-…/session-oeffnen-und-tippen.e2e.mjs:48` „Getipptes kommt in der Session an …“ (wackelt, beobachten). Alle Journeys mit Zwischenablage grün; rot gesehen mit zurückgenommenem `api.clipboard.writeText` (TerminalPane.vue, ShellTerminal.vue) und `readPaste` (TerminalPane.vue): 03 Ausgabe kopieren (:82), 03 Strg+V (:154), 11 Ausgabe der Shell (:118) scheitern am erwarteten Schritt. `npm run check` grün (s. o.).

- 2026-12-14, Orchestrator: Nach dem Merge von origin/main (5791be685) ist der Job im vollen Lauf rot (Rückfrage zu parallelen Schreibern, Strg+Umschalt+R, Markdown-Vorschau u. a. aus main). Zurück in die Bauspalte, Kriterium „E2E grün“ wieder offen; Nachzug in 58.

- 2026-12-15, Orchestrator, Stand 24ac7fdac (main gemergt, testing/56–58 gemergt): `npm run test:e2e:parallel` grün ohne Wiederholung (fake 139 bestanden, 1 übersprungen; real 31, sprache 1, englisch 1; 466 s). `quality:change -- --base origin/main` ohne Befund. `npm run check`: Tests grün (13423), scheitert nur in `fallow health` an `src/renderer/src/components/frame/EnvironmentView.vue:224` (Template, kognitiv 16), Datei gegenüber origin/main unverändert, also aus main. Darum bleibt das Kriterium mit `npm run check` offen.

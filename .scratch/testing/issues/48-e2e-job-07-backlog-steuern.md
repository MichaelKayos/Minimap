---
stage: build
---

# 48: E2E Job 07 „Backlog steuern“ als Journeys

**Früher:** `technik/212`

**What to build:** Die Fälle aus 04-workflow-board, 04b-workflow-board-features, 04c-workflow-board-sessions unter `tests/e2e/fake/` werden zu Journeys in `tests/e2e/jobs/07-backlog-steuern/`, nach unten verschoben oder gestrichen.

**Type:** task

**Blocked by:** 42

**Status:** ready-for-agent

Strategie: `docs/e2e-teststrategie.md`. Rezept: `docs/howto/e2e-journey.md`. Plan: `.scratch/testing/specs/e2e-journeys.md`. Job-Story und Spalte „heute“: Job-Katalog der Strategie, Job 07. Eigene Dateien: 04-workflow-board, 04b-workflow-board-features, 04c-workflow-board-sessions.

## Abnahmekriterien

- [x] `tests/e2e/jobs/07-backlog-steuern/job.md` enthält die Job-Story, die Use Cases mit Auslöser und Ergebnis und je Use Case die Titel seiner Journeys.
- [x] Unter `## Comments` steht die Bestandstabelle: jeder Fall der eigenen Dateien → 1 (Journey), 2 (nach unten) oder 3 (streichen) → Ziel. Fälle, die zu einem anderen Job gehören, liegen als Journey in dessen Ordner, wenn es ihn schon gibt; sonst bleiben sie unter `tests/e2e/fake/` stehen, und der Kommentar im Ticket dieses Jobs nennt sie als seine Fälle.
- [x] Jeder Use Case hat eine Journey für den Hauptweg, höchstens drei Abzweige über eine andere Grenze, jede Journey höchstens zwölf Schritte mit je einem `expect`.
- [x] Für jeden Fall der Kategorie 2 gibt es den Unit- oder Komponententest unter dem Pfad aus der Tabelle.
- [x] Für jede Journey ist „Rot sehen“ (Schritt 7 des Rezepts) gemacht; der scheiternde Schritt steht in der Tabelle.
- [x] Die eigenen Fälle unter `tests/e2e/fake/` sind gelöscht, auch solche, die andere Tickets unter `## Comments` an dieses übergeben haben. `minimumPassed.fake` in `tests/e2e/run.mjs` ist eine Untergrenze mit Puffer: die Zahl der im Lauf bestandenen Fälle und Journeys, abgerundet auf 90 %, damit plattformabhängig übersprungene Fälle und ungleiche Shards nicht scheitern.
- [x] Ändert das Ticket `tests/e2e/support/shared.mjs`, `tests/e2e/support/driver.mjs`, `tests/e2e/fixtures/fixtures.mjs` oder `tests/e2e/run.mjs`, steht das unter `## Comments`; solche Tickets werden nacheinander gemergt.
- [x] Die README-Bilder dieser Dateien entstehen in den Journeys mit `readmeShot`, und `npm run screenshots` liefert weiter alle sechs Bilder.
- [ ] `MINIMAP_E2E_GREP='Backlog steuern' npm run test:e2e -- --stage=fake` und `npm run check` laufen grün.

## Comments

### Bestandstabelle (14. Dezember 2026)

Kategorien: **1** Schritt einer Journey; **2** gehört nach unten, Test neu geschrieben (je einmal rot gesehen); **3** gestrichen, eine Journey oder ein bestehender Test prüft dasselbe (Datei:Zeile nachgesehen). UC = Use Case in `tests/e2e/jobs/07-backlog-steuern/job.md`. Die alten Fälle waren je ein langer `test(…)`; ihre Teile stehen als Teilzeilen. Pfade unter `tests/unit/`, wo nicht anders genannt; `wf/` = `tests/unit/renderer/src/components/workflow/`.

**`04-workflow-board.e2e.mjs`**, 04-a „liest alte Tickets, schreibt Spalte, Referenz und Kriterien …“ (04:35)

| Teil | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| Feature-Zeile: Zähler | 04:38 | 1 | UC 1 „Die Tickets aus .scratch stehen in ihren Spalten …“, Schritt 1 |
| Feature-Zeile: Pfad und Beschreibung | 04:39 | 3 | `wf/FeatureList.test.ts:85` |
| #02 in „Bereit“ | 04:48 | 1 | UC 1, Schritt 2 |
| „Blockiert · #09“ | 04:50 | 3 | `wf/WorkflowBoard.test.ts:49`, `wf/TicketState.test.ts:61` |
| Suche „zwei“, Zähler | 04:51 | 3 | `wf/WorkflowBoard.test.ts:70` |
| „Nur offene“: Zähler mit „ausgeblendet“ | 04:60 | 1 | UC 1, Schritt 3 |
| „Nur offene“: #01 und Spalte „Geschlossen“ fehlen | 04:61 | 3 | `wf/WorkflowBoard.test.ts:79` |
| Schalter bleibt an seinem Platz | 04:57 | bleibt | `fake/04`, an 54 (Maß im echten Fenster, ohne eigenen Auslöser) |
| „Nur offene“ in `settings.json` | 04:68 | 1 | UC 1, Schritt 8 |
| Feature Gamma von außen, „Nur offene“ gilt dort | 04:74 | 1 | UC 1, Schritte 4 und 5 |
| Tab von der Suche zum Filter, Leertaste | 04:85 | 2 neu | `wf/WorkflowBoard.test.ts:257` (Reihenfolge und echtes Kästchen; Tab und Leertaste macht der Browser) |
| Liste: Reihenfolge der Spalten, gemerkt | 04:99 | 1 | UC 1, Schritte 6 bis 8; Reihenfolge auch `wf/WorkflowBoard.test.ts:102` |
| Liste: Auswahl für verschiebbare, Text für geschlossene Zeilen | 04:102 | 2 neu | `wf/WorkflowBoard.test.ts:237` |
| „Nur offene“ wirkt auf die Liste | 04:118 | 1 / 2 neu | UC 1, Schritt 7; `wf/WorkflowBoard.test.ts:237` |
| Klick in der Liste öffnet Details, Zeile markiert | 04:123 | 2 neu | `wf/WorkflowBoard.test.ts:248` |
| Liste neben den Details bei 1200 px | 04:126 | bleibt | `fake/04`, an 54 |
| zurück zum Board, gemerkt | 04:162 | 3 | `wf/WorkflowBoard.test.ts:102` |
| Klick auf die Karte öffnet Details | 04:171 | 1 | UC 4 „Das Ticket wandert nach „Bauen“ …“, Schritt 2 |
| Enter auf eine andere Karte: Fokus auf der Überschrift | 04:174 | 2 neu | `wf/TicketDetails.test.ts:345` |
| Details mit „mit Kommentar“, README-Bild `workflow-ticket` | 04:182 | 1 | UC 4, Schritt 2 |
| 1200 × 800: Aktionen in einer Zeile; 640 px ohne Überlauf | 04:184 | bleibt | `fake/04`, an 54 |
| Schreibfehler: Grund, Auswahl zurück, Datei gleich, keine `.tmp` | 04:239 | 1 | UC 4, Abzweig „Ist das Ticket schreibgeschützt …“ |
| Spalte wählen: `stage: build`, Rest bleibt, Karte in „Bauen“ | 04:255 | 1 | UC 4, Schritte 3 und 4 |
| README.md aus dem Explorer aufs Ticket ziehen | 04:264 | 1 | UC 5 „README.md hängt als Referenz am Ticket …“, Schritte 3 und 4 |
| „Datei auswählen“ per Tastatur, kein zweiter Eintrag | 04:267 | 2 neu | `wf/TicketReferences.test.ts:155`; Dateisuche öffnen und wählen: `wf/TicketReferences.test.ts:137` |
| „Pfad eingeben …“: fehlender Pfad, Entfernen | 04:281 | 1 | UC 5, Schritte 5 und 6 |
| Feld erst auf Wunsch; `../draussen.md` als Hinweis, nicht als Fehler | 04:281, 04:286 | 3 | `wf/TicketReferences.test.ts:61`, `:79` |
| Von außen geändert: nichts geschrieben, Konflikt | 04:299 | 1 | UC 4, Abzweig „Hat sich die Datei von außen geändert …“, Schritte 2 und 3 |
| Konflikt gehört zu #02, #03 ohne leeren Kasten | 04:316 | 3 | `wf/TicketDetails.test.ts:128` |
| „Auf neuem Stand anwenden“ | 04:320 | 1 | UC 4, Abzweig Konflikt, Schritt 4 |
| Schließen erst mit allen Kriterien, Rückfrage, resolved | 04:329 | 1 | UC 4, Schritte 5 bis 8 |
| geschlossen: keine Spaltenauswahl | 04:342 | 3 | `wf/TicketDetails.test.ts:157` |
| „Wieder öffnen“ holt den Status zurück | 04:345 | 1 | UC 4, Schritte 9 und 10 |
| Referenz öffnet die Vorschau | 04:355 | 1 | UC 5, Schritt 7 |

**`04b-workflow-board-features.e2e.mjs`**

| Teil | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 04b-a „legt Feature und Ticket an, startet daraus eine Session …“ | 04b:43 | | |
| · „Neues Feature“: Ergebnis-Zeile | 04b:48 | 1 | UC 2 „Das neue Feature liegt mit spec.md und erstem Ticket …“, Schritt 2 |
| · „Anlegen + Feature klären“, Vertrauen, Session am Ticket, Eingang | 04b:52 | 1 | UC 2, Schritte 3 bis 6 |
| · Suche im Feature Backlog | 04b:78 | 3 | `wf/FeatureList.test.ts:114`, `:127`; `wf/FeatureList.ssr.test.ts:193`; `renderer/src/stores/workflow-navigation.test.ts:44` |
| · Namenskollision, Esc fragt nach | 04b:99 | 3 | `wf/NewFeatureDialog.test.ts:136`, `:184`; `main/workflow/workflow.test.ts:342` |
| · Neues Ticket: `needs-triage` | 04b:119 | 1 | UC 3 „Das neue Ticket liegt in issues/ …“, Schritt 6 |
| · abgelehnter Start lässt das Ticket ohne Session | 04b:126 | 3 | `renderer/src/stores/new-session.test.ts:47` (gescheiterter Start, derselbe Weg) |
| · schreibgeschützt: Verknüpfung scheitert, „Erneut verknüpfen“ | 04b:130 | 1 | UC 3, Abzweig „Scheitert die Verknüpfung am schreibgeschützten Ticket …“ |
| · Start-Knopf und Vorlagen-Auswahl in den Details (Triage) | 04b:159 | 3 | `wf/TemplateSplitButton.test.ts:35`, `:46`, `:66`; `wf/TemplatePicker.test.ts:48`, `:65`, `:75`; `shared/workflow/board.prompts.test.ts:49`, `:73`; `renderer/src/stores/workflow-board.test.ts:146`; Name nach der Standard-Vorlage: `wf/TicketState.test.ts:42`, `:54` |
| · Ticket-Link der Session zurück zu den Details | 04b:184 | 3 | `wf/TicketLink.test.ts:35` |
| · Session aus den Details öffnen | 04b:180 | 2 neu | `wf/TicketDetails.test.ts:353` |
| · Haken folgt der Einstellung, abgewählt keine Session | 04b:188 | 3 | `wf/NewTicketDialog.test.ts:157`, `:104` |
| · „Neuer Bug“: Felder, Pflichtfeld, Abschnitte, Kriterium, Typ auf Karte und Liste | 04b:200 | 3 | `wf/NewTicketDialog.test.ts:274`, `:283`, `:293`; `main/workflow/workflow.test.ts:279`; `wf/WorkflowBoard.ssr.test.ts:120`, `:195` |
| · Bug: `**What to build:**` und `**Type:** bug` als Zeilen | 04b:222 | 2 neu | `shared/workflow/new-markdown.test.ts:38` |
| · „Neues Ticket“ ohne Typ Bug | 04b:235 | 3 | `wf/NewTicketDialog.test.ts:57` |
| 04b-b „speichert Basisordner und Spalten je Umgebung …“ | 04b:245 | | |
| · Abschlussspalte bleibt, Knopf per Tab erreichbar | 04b:254 | 3 | `wf/WorkflowConfigDialog.test.ts:65` (`aria-disabled` statt `disabled`, ein Klick entfernt nichts) |
| · Basisordner: „Ordner gefunden.“ | 04b:282 | 1 | UC 7 „Tickets aus dem eigenen Basisordner …“, Schritt 2 |
| · Basisordner: ungültig, fehlt, Speichern bleibt | 04b:276 | 3 | `wf/WorkflowConfigDialog.test.ts:126`; `renderer/src/workflow/config-dialog.test.ts:129`, `:159` |
| · Spalte umbenennen, speichern | 04b:284 | 1 | UC 7, Schritte 3 bis 5 |
| · Haken für Sessions aus, kein Prompt-Feld | 04b:286 | 3 | `wf/WorkflowConfigDialog.test.ts:190` |
| · ohne Sessions: Feature und Ticket legen nur Dateien an | 04b:292 | 3 | `wf/NewFeatureDialog.test.ts:82`; `main/workflow/workflow.archive.test.ts:226`; `wf/NewTicketDialog.test.ts:157`, `:104` |
| · nach dem Wiederöffnen vom neuen Ort | 04b:309 | 1 | UC 7, Schritte 6 und 7; je Umgebung: `main/workflow/config-store.test.ts:49` |

**`04c-workflow-board-sessions.e2e.mjs`**

| Teil | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 04c-a „merkt sich „Danach gleich eine Session starten“ je Dialog …“ | 04c:37 | | |
| · Pfeil in „Neues Ticket“: „Für das neue Ticket“ | 04c:69 | 3 | `wf/NewTicketDialog.test.ts:252` |
| · Esc in der Auswahl: zurück in „Neues Ticket“, Titel bleibt | 04c:73 | 2 neu | `wf/NewTicketDialog.test.ts:208` |
| · Session im Vollbild, Ticket mit Session, Zurück ins Board mit dem Ticket, Eingang | 04c:77 | 1 | UC 3, Hauptweg |
| · Wahl in `settings.json` | 04c:93 | 3 | `wf/NewTicketDialog.test.ts:173` |
| · Wahl gemerkt, Abbrechen merkt nichts | 04c:99 | 3 | `wf/NewTicketDialog.test.ts:162`, `:173`, `:185` |
| · Bug getrennt | 04c:120 | 3 | `wf/NewTicketDialog.test.ts:167`, `:220` |
| · Bug: Abbrechen merkt nichts | 04c:124 | 2 neu | `wf/NewTicketDialog.test.ts:195` |
| 04c-b „füllt aus dem Raster mit einer Vorlage ohne Feature den Dialog „Neue Session“ vor“ | 04c:152 | | Keine Grenze: alles im Fenster, darum kein Job nötig |
| · Pfeil: Auswahl, Vorgaben ohne Standard, `/grilling` | 04c:166 | 3 | `wf/TemplatePicker.test.ts:140` |
| · Esc verbraucht, Fokus zurück auf den Pfeil | 04c:179 | 3 | `wf/TemplatePicker.test.ts:120`; `wf/TemplateSplitButton.test.ts:66` |
| · „Weiter“: „Neue Session“ mit dem geänderten Prompt, nichts gestartet | 04c:185 | 2 neu | `renderer/src/components/sessions/NewSessionCard.test.ts:158`; `wf/TemplatePicker.test.ts:181`; ohne Ticket-Block: `renderer/src/components/dialogs/NewSessionDialog.test.ts:205` |
| · „Mit Optionen“: leerer Prompt | 04c:200 | 2 neu | `renderer/src/components/sessions/NewSessionCard.test.ts:170` |
| 04c-c „öffnet über „Mit Optionen…“ den Dialog mit Ticket-Block …“ | 04c:211 | | |
| · „Mit Optionen…“ an der Karte: Dialog mit Prompt und Ticket-Block | 04c:224 | 3 | `wf/TemplatePicker.test.ts:107`; `wf/TemplateSplitButton.test.ts:110`; `renderer/src/stores/workflow-board.test.ts:277`; `renderer/src/components/dialogs/NewSessionDialog.test.ts:154`, `:193`, `:79` |
| · Alt+Klick öffnet den Dialog mit der Standard-Vorlage | 04c:246 | 3 | `wf/TicketState.test.ts:42`; `renderer/src/stores/workflow-board.test.ts:425` |
| · Tooltip „Alt+Klick: mit Optionen“ an der Karte | 04c:245 | 2 neu | `wf/TicketState.test.ts:54` |
| · laufende Session am Ticket: „frei“ | 04c:259 | 1 | UC 6, Abzweig „Läuft schon eine Session am Ticket …“, Schritt 1 |
| · Rückfrage, Fokus auf „Zur Session wechseln“ | 04c:281 | 1 | UC 6, Abzweig, Schritt 2 |
| · „Abbrechen“ tut nichts, Fokus zurück | 04c:285 | 3 | `wf/StartQuestionDialog.test.ts:54`; `renderer/src/stores/workflow-board.test.ts:387` |
| · dieselbe Rückfrage aus den Details, Esc | 04c:290 | 3 | `renderer/src/composables/use-ticket-next-step.test.ts:39`; `wf/StartQuestionDialog.test.ts:54` |
| · „Zur Session wechseln“, Zurück ins Board | 04c:299 | 1 | UC 6, Abzweig, Schritte 3 und 4 |
| · „Trotzdem neue starten“, abgelehnter Start | 04c:308 | 3 | `renderer/src/stores/workflow-board.test.ts:398`; `renderer/src/stores/new-session.test.ts:47` |

Neu ohne alten Fall: UC 6, Hauptweg „Die Session startet mit eigenem Auftrag am Ticket, und das Ticket rückt nach „Bauen““. Einen gelungenen Start an einer bestehenden Karte prüfte bisher kein Fall.

**Was in `tests/e2e/fake/` bleibt:** `04-workflow-board.e2e.mjs` behält einen Fall „hält Filter, Liste, Details und schmales Fenster in ihrem Platz (workflow-board/28, 46)“ mit den Maßen von 04:57, 04:126 und 04:184 (happy-dom misst kein Layout). `04b` und `04c` sind gelöscht. `tests/e2e/support/workflow-board.mjs` bleibt für diesen Fall und `32b-suche-quellen`; seine nicht mehr genutzten Hilfen (`openCard`, `backToFeatures`, `waitForFile`, `dismiss`, `agentsFile`) sind entfernt.

### Rot gesehen (14. Dezember 2026)

**Journeys:** acht zurückgenommene Wirkungen in `src/`, `npm run build:e2e`, dann `MINIMAP_E2E_GREP='Backlog steuern'`. Im ersten roten Lauf schrieb `writeLink` trotz Änderung weiter (Vorrang von `&&` vor `?:`): 7 rot, 4 grün. Richtig zurückgenommen, im zweiten Lauf 11 von 11 rot, jede an ihrem eigenen Schritt. Danach `git checkout -- src`, `git status --short src` leer, neu gebaut.

| Journey | Zurückgenommen | Rot im Schritt |
| --- | --- | --- |
| UC 1 Backlog überblicken | `workflow-navigation.ts` `setLayout` schreibt nichts | Ansicht „Liste“ wählen |
| UC 2 Feature anlegen | `workflow-writes.ts` `writeLink` schreibt keine Verknüpfung | Dem Ordner vertrauen |
| UC 3 Ticket anlegen | wie UC 2 | Titel „Direkt“, „Anlegen + Ticket bearbeiten“ |
| UC 3, Abzweig schreibgeschützt | wie UC 2 (Hinweis erscheint, Wiederholen scheitert) | „Erneut verknüpfen“ |
| UC 4 Ticket bewegen | `reopenTicket` tut nichts | „Wieder öffnen“ |
| UC 4, Abzweig schreibgeschützt | `update` merkt einen Schreibfehler nicht vor | Ticket schreibschützen, Spalte „Nachprüfen“ wählen |
| UC 4, Abzweig von außen geändert | `reapply` schreibt nicht | „Auf neuem Stand anwenden“ |
| UC 5 Datei an ein Ticket hängen | `TicketReferences.vue` `addReference` schreibt nicht | README.md aus dem Explorer aufs Ticket ziehen |
| UC 6 Session an einem Ticket | wie UC 2 | „Session starten“ |
| UC 6, Abzweig laufende Session | `answerStart('open')` tut nichts | „Zur Session wechseln“ |
| UC 7 Workflow einrichten | `WorkflowConfigDialog.vue` speichert den alten Basisordner | Speichern |

**Neue Komponenten- und Unit-Tests:** je einmal rot mit zurückgenommener Wirkung, danach `src/` zurück und grün.

| Test | Zurückgenommen |
| --- | --- |
| `wf/WorkflowBoard.test.ts:237` | `BoardTicketList.vue`: Auswahl auch für geschlossene Zeilen |
| `wf/WorkflowBoard.test.ts:248` | `BoardTicketList.vue`: Zeile nicht markiert |
| `wf/WorkflowBoard.test.ts:257` | `BoardFilters.vue`: `tabindex="-1"` am Kästchen |
| `wf/TicketDetails.test.ts:345` | `TicketDetails.vue`: kein Fokus auf der Überschrift |
| `wf/TicketDetails.test.ts:353` | `TicketSessionItem.vue`: Klick öffnet nichts |
| `wf/TicketReferences.test.ts:155` | `TicketReferences.vue`: schon verknüpfte Datei wird geschrieben |
| `wf/NewTicketDialog.test.ts:195` | `NewTicketDialog.vue`: Abbrechen merkt die Wahl |
| `wf/NewTicketDialog.test.ts:208` | `TemplatePicker.vue`: Esc meldet kein `close` |
| `wf/TicketState.test.ts:54` | `TicketStateActions.vue`: Alt+Klick fehlt im Tooltip |
| `renderer/src/components/sessions/NewSessionCard.test.ts:158`, `:170` | `NewSessionCard.vue`: Vorlagen-Prompt statt des geänderten, Prompt bei „Mit Optionen“ |
| `shared/workflow/new-markdown.test.ts:38` | `new-markdown.ts`: Typ in Großbuchstaben |

### E2E-Läufe (fake, mit Sperre, 14. Dezember 2026)

| Lauf | Filter | Ergebnis |
| --- | --- | --- |
| 1 | `Backlog steuern` | 0 bestanden, 11 fehlgeschlagen: Ansichten stehen im Reiter „Work“ (Hilfe angepasst) |
| 2 | `Backlog steuern` | 7 bestanden, 4 fehlgeschlagen, 3,0 min (Selektoren, Zeilenumbrüche) |
| 3 | `Backlog steuern` | 10 bestanden, 1 fehlgeschlagen, 1,9 min (Leerzeile nach dem neuen Frontmatter) |
| 4 | `schließt sich und öffnet sich wieder` | 1 fehlgeschlagen (Inhalt der Datei nun in der Meldung) |
| 5 | `hält Filter, Liste, Details` (Rest in `fake/04`) | 1 bestanden, 17,2 s |
| rot 1 | `Backlog steuern`, `src/` zurückgenommen | 4 bestanden, 7 fehlgeschlagen, 3,5 min (`writeLink` noch wirksam) |
| rot 2 | `Backlog steuern`, `src/` zurückgenommen | 11 fehlgeschlagen, s. o. |
| grün | `Backlog steuern`, `src/` zurück, neu gebaut | 11 bestanden, 0 übersprungen, 1,5 min |

**Zahlen:** Journeys neu 11 (7 Use Cases: 7 Hauptwege, 4 Abzweige). Alte Fälle entfernt 6 (1 aus `04`, 2 aus `04b`, 3 aus `04c`); `fake/04` behält dafür einen neuen, kleinen Fall mit den Maßen (an 54 übergeben). `tests/e2e/run.mjs` unverändert. README-Bilder: `workflow-features` (UC 1, Schritt 1) und `workflow-ticket` (UC 4, Schritt 2) rufen weiter `readmeShot`. Geprüft mit `MINIMAP_E2E_GREP='Backlog steuern'`, `MINIMAP_SCREENSHOT_OUTPUT_DIR` auf einen Ordner außerhalb des Repos und `node tests/e2e/run.mjs --screenshots --shard=1/1` (mit `--shard` fehlen die übrigen vier Bilder ohne Fehler): 11 bestanden, „README-Screenshots (2 von 6)“, beide Bilder entstehen. Ein voller Lauf von `npm run screenshots` war nicht beauftragt.

**Geteilte Dateien:** `shared.mjs`, `driver.mjs`, `fixtures.mjs` und `harness.mjs` unverändert. `tests/e2e/support/workflow-board.mjs`: nicht mehr genutzte Hilfen entfernt, `ticket` nicht mehr exportiert; bleibt für `fake/04` und `fake/32b`.

**Entscheidungen:** Die Ansichten der Seitenleiste stehen im Reiter „Work“; die Hilfe `openBacklog` wählt ihn. Ein Ticket ohne Frontmatter bekommt beim Verschieben `---\nstage: build\n---\n` und eine Leerzeile danach; die Journey prüft, dass der Rest Zeichen für Zeichen bleibt. Der Hinweis zur gescheiterten Verknüpfung wird im Kopf der Session als `status` „Die Verknüpfung mit Alpha #04 ist gescheitert. Die Session läuft weiter.“ geprüft, nicht als Absatz im Raster.

- 2026-12-14, Orchestrator: gebaut in Welle 3, Prüfung am Ende. Commits 8f68f89b8 bis 6c082f166. Gezielt 11/11 grün, je Journey rot gesehen. Journeys +11, alte Fälle -6, ein Restfall in fake/04 an 54.
### Übergabe von 44 (14. Dezember 2026)

Ein Fall aus `tests/e2e/fake/22b-session-baum-menue.e2e.mjs` gehört zu Job 07 (Ticket aus dem Session-Baum im Board öffnen), übergeben von 44:

- „Tickets: Klick auf den Titel und „Ticket öffnen“ im Menü öffnen das Ticket im Board“, `22b-session-baum-menue.e2e.mjs:58`

Hilfen: `tests/e2e/support/session-tree.mjs`. Die Datei enthält daneben Fälle für 47 und 51.

- 2026-12-14, Orchestrator, Gesamtprüfung: `npm run check` auf da3a35991 grün (885 Testdateien, 9766 Tests bestanden, 36 übersprungen; Build, Budget und fallow ohne Befund). `npm run quality:change -- --base 5c84227d1` ohne neuen Befund.
  - Voller Fake-Lauf (Windows, Bildschirm gesperrt): 123 bestanden, 1 übersprungen, 8 gescheitert, 16,9 min, Untergrenze 117 erfüllt. 7 Fehler sind die Journeys mit Zwischenablage (01 nachinstallieren, 02 beendete-nachlesen, 03 ausgabe-lesen und Strg+V, 04 datei-ansehen, 05 Zwischenablage, 11 ausgabe-der-shell): bei gesperrtem Bildschirm ist die Zwischenablage für alle Prozesse unerreichbar. 1 Fehler `04/dateien-loeschen:76` (Entf erreichte den Explorer nicht), im Lauf von Job 04 allein grün (12 bestanden, nur datei-ansehen an der Zwischenablage gescheitert): wackelig, beobachten.
  - Fehlt: ein voller Lauf bei entsperrtem Bildschirm, am besten `npm run test:e2e:parallel`; deshalb bleiben die Kriterien mit grünem `test:e2e`/GREP-Lauf offen.

- 2026-12-14, Orchestrator, Lauf bei entsperrtem Bildschirm auf 2ea36d91e: `npm run test:e2e:parallel` grün (fake in 4 Teilen: 130 bestanden, 1 übersprungen; real 4, sprache 1, englisch 1 grün; 267 s). Unter Last einmal gescheitert, einzeln grün: `jobs/03-…/session-oeffnen-und-tippen.e2e.mjs:48` „Getipptes kommt in der Session an …“ (wackelt, beobachten). Alle Journeys mit Zwischenablage grün; rot gesehen mit zurückgenommenem `api.clipboard.writeText` (TerminalPane.vue, ShellTerminal.vue) und `readPaste` (TerminalPane.vue): 03 Ausgabe kopieren (:82), 03 Strg+V (:154), 11 Ausgabe der Shell (:118) scheitern am erwarteten Schritt. `npm run check` grün (s. o.).

- 2026-12-14, Orchestrator: Nach dem Merge von origin/main (5791be685) ist der Job im vollen Lauf rot (Rückfrage zu parallelen Schreibern, Strg+Umschalt+R, Markdown-Vorschau u. a. aus main). Zurück in die Bauspalte, Kriterium „E2E grün“ wieder offen; Nachzug in 58.

- 2026-12-15, Orchestrator, Stand 24ac7fdac (main gemergt, testing/56–58 gemergt): `npm run test:e2e:parallel` grün ohne Wiederholung (fake 139 bestanden, 1 übersprungen; real 31, sprache 1, englisch 1; 466 s). `quality:change -- --base origin/main` ohne Befund. `npm run check`: Tests grün (13423), scheitert nur in `fallow health` an `src/renderer/src/components/frame/EnvironmentView.vue:224` (Template, kognitiv 16), Datei gegenüber origin/main unverändert, also aus main. Darum bleibt das Kriterium mit `npm run check` offen.

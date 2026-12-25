# Erhebung Projekt-Kit (geteilte-domaene/09)

Stand: Worktree `feature-zielarchitektur-umbau-tickets`, Commit `eb2136528`, 24.12.2026. Nur gelesen; die Größen sind mit dem rolldown des Repos (1.2.19) im Speicher gebündelt und gemessen (`generate`, nichts geschrieben), mit den Optionen aus `scripts/diagrams/bundle.mjs:12-14`.

**Kurz:** Die Parser für Tickets, Board, Blocker, Spur und `ENVIRONMENT.md` liegen heute schon rein in `src/shared`; ihnen fehlt nur ein gemeinsamer Gang durch die Ordner. Drei Parser sind inhaltlich rein, liegen aber in `src/main` (Akten der Pull Requests, Agentenprofile, Auflisten der Workflows). Das ganze Kit misst gebündelt rund 250 KB minifiziert (rund 545 KB lesbar); davon sind 170 KB `yaml` und `@xmldom/xmldom`. Zwei Fallen ziehen den ganzen i18n-Katalog ins Bündel: jeder Import aus `src/shared/workflow/write-plan.ts` (zwei kleine Helfer allein: 585 KB minifiziert) und `validateWorkflow` (das Kit wüchse von 234 auf 814 KB minifiziert). Und: Das lesbare Bündel trägt je Modul einen Kommentar mit dessen Pfad; der Vergleichstest braucht dafür eine Lösung (Punkt 7).

## Tabelle

„Rein“ heißt: liegt in `src/shared`, importiert weder Electron noch Node-Module noch `src/main`, hält keinen veränderlichen Zustand. Im gemessenen Gesamtbündel gibt es auf Modulebene nur feste Nachschlagetabellen (`config.ts`, `session-tasks.ts`, `bpmn/xml.ts`, `template-variables/registry.ts`), keinen Zustand, der sich ändert.

| Abfrage | Funktion (Signatur) | Datei | rein? | fehlt |
|---|---|---|---|---|
| Tickets | `readTicket(path: Ticket['path'], text: string, hash: string): Ticket \| undefined`; `featureInfo(id, spec)`; `ISSUE_FILE`; `ticketLocation(path)` | `src/shared/workflow/markdown.ts:181`, `:223`, `:26`, `:164` | ja. Schwerste Abhängigkeit: `valibot` (über `model.ts` → `brands.ts`); Frontmatter liest ein eigener Zeilenleser, kein `yaml` | Der Gang durch die Ordner (welcher Ordner ist ein Bereich, Grenzen, versteckte Einträge) liegt hinter dem Port in `src/main/workflow/read.ts:54-147`, mit Gedächtnis (`:30-51`). Seine reinen Helfer `visibleEntries` und `featureShape` stehen in `src/shared/workflow/write-plan.ts:159`, `:177`; diese Datei zieht den i18n-Katalog (siehe 3d). `hash` und die Marke `EntryPath` braucht das Kit nicht (`scripts/ueberblick/lesen.ts:60` gibt `''` und castet). |
| Board (Spalten, Stufe) | `columnOf(ticket, config): string`; `statusColumn(status, config)`; `countTickets(…)`; `reviewColumn(config)`; `parseRepoConfig(text, defaults): RepoConfigParse`; `defaultConfig(titles, prompt, featurePrompt, boardPrompt): WorkflowConfig` | `src/shared/workflow/board.ts:35`, `:23`, `:106`, `:193`; `src/shared/workflow/repo-config.ts:15`; `src/shared/workflow/config.ts:85` | ja. `valibot`; `config.ts:21` zieht über `prompt.ts` Prompt-Kennungen, Vorlagenvariablen und `session-tasks.ts` mit (rund 32 KB lesbar, die das Kit nicht braucht) | Ohne `.minimap/workflow.json` gilt in der App die lokale Konfiguration aus den Einstellungen (`src/main/workflow/repo-config.ts:41-53`): Zustand außerhalb des Ordners. Das Kit kann dann nur die Vorgabe zeigen und muss das als Wort sagen. Die Titel der Vorgabe-Spalten kommen in der App aus dem Katalog (`src/main/workflow/config-store.ts:12-19`); `ueberblick` gibt sie fest vor (`scripts/ueberblick/lesen.ts:39-48`). |
| Blocker | `openBlockers(ticket, tickets, doneInMain): Blocker[]`; `blockerLabel(blocker)`; `splitBlockerId(id)` | `src/shared/workflow/board.ts:77`, `:67`; `src/shared/workflow/markdown.ts:125` | ja | `doneInMain` errechnet die App über Worktrees (`WorkflowSnapshot.doneInMain`, `src/shared/workflow/model.ts:246-262`). In einem einzelnen Klon ist `[]` richtig: Jedes Ticket hat `worktree === undefined`, es zählt `isDone` (`board.ts:78-79`). |
| Akten der Pull Requests, Stufe | `parseRecord(source: string): RecordContent \| undefined` mit `recordSchema`; `ticketsIn(body)`; `prStages` | `src/main/pull-requests/records.ts:95`, `:7-35`, `:85`; `src/shared/pull-requests.ts:7` | **nein, falscher Ort.** Der Parser liegt in `src/main`, importiert aber nur `valibot`, `yaml` und Typen aus `src/shared` (`records.ts:1-3`). Schwerste Abhängigkeit: `yaml` (111 KB minifiziert) | Verschieben nach `src/shared`. Der Parser gibt von `blocked_by` nur `ref` weiter (`records.ts:131`), nicht Art, Grund und seit wann; `claim` liest er nicht. `favorite`, `notes`, `approval` kommen aus den Nutzerdaten (`src/main/pull-requests/state.ts:24-32`, `src/main/adapters/app-data/pull-request-profile.ts:9`), `worktree` und der Abgleich über Worktrees aus Git (`src/main/pull-requests/files.ts:22-32`, `:78-88`): dafür ist Minimap nötig. Zweiter Parser: `scripts/lib/pr-record.mjs:352` (siehe 4). |
| Workflows | `readBpmn(text): { definition, metadata } \| WorkflowProblem \| { reason: 'xml' \| 'unsupported' }`; `readWorkflow(input)`; `workflowPreview(definition)`; `validateWorkflow(definition)` | `src/shared/workflows/bpmn/read.ts:169`; `src/shared/workflows/model.ts:85`; `src/shared/workflows/preview.ts:3`; `src/shared/workflows/validation.ts:251` | `readBpmn`: ja (`@xmldom/xmldom` 58 KB minifiziert, `valibot`). `validateWorkflow`: ohne Node und Electron, aber **nicht tragbar**: 538 Module, 679 KB minifiziert (1 340 KB lesbar, davon 982 KB i18n) | Auflisten, Kurzform und Prüfung der eingefrorenen Fassungen liegen in `src/main`: `summary` (`src/main/workflows/library.ts:22-25`), Prüfsumme gegen den Dateinamen (`:30`, `:35`, `:39`), `frozenName`, `archived`, `publicationFile` (`src/main/workflows/publications.ts:6-8`), der Ordnergang hinter dem Port (`src/main/workflows/files.ts:41-50`). Läufe eines Workflows sind Zustand der App. |
| Agenten | `readProfile(source): AgentProfile \| FrontmatterProblem`; `readFrontmatter(source, check)`; `readProfileDocument(source)`; Schema `agentProfileSchema`; Ordner `agentProfileDir` | `src/main/agent-profiles/markdown.ts:58`, `:19`, `:54`; `src/shared/agent-profiles/model.ts:24`; `src/shared/agent-profiles/files.ts:12` | **nein, falscher Ort**, dazu `Buffer.byteLength` (`markdown.ts:23`), ein Global von Node. Importiert sonst nur `yaml`, `valibot` und `src/shared` (`markdown.ts:5-10`) | Verschieben nach `src/shared`, `Buffer` durch `TextEncoder` ersetzen (wie `src/main/workflows/files.ts:19`). Eine Liste aller Profile gibt es nur privat und nur als Kennungen: `agentsIn` (`src/main/app/access-parts.ts:61-69`). Aktivierung und Rechte liegen in den Einstellungen (`agentApiAccess`, `access-parts.ts:53-56`), die Vorgabe-Agenten des Kerns im Katalog (`src/shared/agent-profiles/default-agents.ts:6`): dafür ist Minimap nötig. `files.ts:7` importiert aus `contract/` (Ticket 04 des Bereichs). |
| Spur Anforderung → Ticket, `## Gates` | `readPlan(text): Plan`; `readTicket(text, file): TraceTicket`; `ticketsOfPlan(planFile, tickets)`; `linkRequirements(plan, own)`; `isProven(c)`; dazu `trace(plan, planFile, tickets)` und `report(result)` | `src/shared/workflow/plan-trace.ts:110`, `:171`, `:187`, `:191`, `:184`; `scripts/lib/wertstrom.mjs:56`, `:96` | `plan-trace.ts`: ja, ganz ohne Importe (`plan-trace.ts:4`). `trace`, die Lücken und `report` liegen in `scripts/lib`, nicht in `src/shared` | `trace` und die Lückenregeln (`wertstrom.mjs:17-88`) gehören zur Fachlogik und liegen außerhalb von `src/shared`. `plan-trace.ts:171` ist ein zweiter Ticket-Parser neben `markdown.ts:181` (siehe 4). |
| `ENVIRONMENT.md` | `readEnvironmentText(source): Read`; `fieldsValid(fields)` | `src/shared/environment-file/read.ts:80`, `:113`; Modell `src/shared/environment-file/model.ts` | ja. `yaml`, `valibot` | Nichts am Code. Offen ist die Quelle des Backlog-Ordners: Das Board nimmt `root` aus `.minimap/workflow.json` (`src/shared/workflow/model.ts:76`, `config.ts:23`, `:92`); das Feld `backlog` wird gelesen, bearbeitet und beim Anlegen vorgeschlagen, aber kein Leser des Boards nimmt es: `backlog` kommt unter `src/main` nur in `src/main/environment/environment-file.ts:76` und `:166-167` vor (ADR `0038:3`: „was die Felder steuern, steht aus“). |

## 3 Was zu verschieben oder zu trennen wäre

**a) Akten der Pull Requests (klein, rund 100 Zeilen).** `recordSchema`, `parseRecord`, `ticketsIn`, `githubOf`, `assignments`, `isMerged` aus `src/main/pull-requests/records.ts:5-138` nach `src/shared` (etwa `src/shared/pull-request-record.ts`); `newRecord` und `writeRecord` bleiben. Zwei Importeure in `src/main` (`files.ts:6`, `index.ts`), fünf Testdateien unter `tests/unit/main/pull-requests/`. Für die Abfrage „Blocker“ sollte das Leseergebnis Art, Grund und Datum eines Blockers und `claim` mittragen; heute fallen sie weg (`records.ts:131`).

**b) Agentenprofile (klein, rund 75 Zeilen).** `readFrontmatter`, `readProfileDocument`, `readProfile` aus `src/main/agent-profiles/markdown.ts` nach `src/shared/agent-profiles/read.ts`. `src/main/agent-profiles/index.ts:5` reicht sie weiter, also bleiben die sieben Importeure in `src/main` und sechs Testdateien unberührt. `Buffer.byteLength` (`:23`) durch `new TextEncoder().encode(source).length` ersetzen. Dazu eine reine Funktion „Profile aus Dateinamen und Texten“, die `agentsIn` (`access-parts.ts:61`) mitnutzt.

**c) Workflows auflisten (klein, rund 40 Zeilen).** `frozenName`, `archived`, `publicationFile` (`src/main/workflows/publications.ts:6-8`) und `summary` (`src/main/workflows/library.ts:22-25`) nach `src/shared/workflows/`; dazu eine reine Funktion „Datei lesen“ aus `library.ts:32-41` (Name, Text, Prüfsumme → Dokument oder Grund), der die Prüfsumme hereingereicht wird. Die Bibliothek ruft sie mit dem Port, das Kit mit `node:crypto`.

**d) Lesehelfer aus `write-plan.ts` lösen (klein, wichtig).** Gemessen: Ein Bündel, das nur `visibleEntries` und `featureShape` aus `src/shared/workflow/write-plan.ts` nimmt, hat 495 Module und 585 KB minifiziert; rolldown wirft den Katalog nicht heraus. Der Weg: `write-plan.ts:9` → `apply-change.ts:8` → `review-write.ts:5` → `i18n/index.ts` → `i18n/de/index.ts:61` → `plugins/registry.ts`. Die vier reinen Helfer `ticketTarget` (`:20`), `isFolderName` (`:28`), `visibleEntries` (`:159`), `featureShape` (`:177`) gehören in ein Modul ohne diese Importe (etwa neben `paths.ts`). Dazu eine reine Funktion „welche Ordner sind Bereiche, welche Dateien Tickets“ mit den Grenzen aus `src/main/workflow/read.ts:15-19`, damit App, `ueberblick` und Kit dieselbe Regel nutzen. Heute weicht `ueberblick` ab: nur Ordner mit `spec.md` (`scripts/ueberblick/lesen.ts:68`), die App auch solche mit `map.md` oder `issues/` (`read.ts:120`).

**e) Spur (klein bis mittel).** `trace` und die Lückenregeln aus `scripts/lib/wertstrom.mjs:17-88` nach `src/shared/workflow/`; `report` (`:96`) bleibt Ausgabe. Der Bündler nimmt `scripts/lib/wertstrom.mjs` auch so (gemessen: 6,1 KB minifiziert), das Verschieben ist also kein harter Blocker für Ticket 10. Die zwei Ticket-Parser zu einem zu machen ist mittel: `plan-trace.ts` darf heute nichts importieren, weil Node die Datei für `wertstrom:spur` direkt lädt (`plan-trace.ts:4`); sobald sie auf `markdown.ts` baut, muss `wertstrom:spur` gebündelt laufen wie `ueberblick` oder im Kit aufgehen.

**f) Board-Form ohne Prompts (klein, kein Blocker).** `parseRepoConfig` braucht für Spalten, Zuordnung, Basisordner und Epics keine Prompt-Texte. Solange `config.ts:21` `./prompt` importiert, kommen `prompts/` (12,2 KB), `template-variables/` (11,0 KB) und `session-tasks.ts` (6,7 KB) ins Kit. Trennen spart rund 32 KB lesbar (etwa 13 KB minifiziert).

**g) `validateWorkflow` tragbar machen (mittel bis groß, kein Blocker).** Zwei Wege führen in Katalog und Vertrag: `validation.ts:6` → `decision-row.ts:4` → `service.ts:3` → `write-plan.ts` (siehe d), und `validation.ts:1` → `triggers.ts` → `contract/events/index.ts` → `plugins/index.ts` → `plugins/design-studio/index.ts` → `i18n/de/studio.ts`. Der zweite ist der Befund von Ticket 04 des Bereichs („Domäne importiert nicht aus dem Vertrag“). Ohne `write-plan.ts` bleiben noch 279 Dateien in der Hülle. Empfehlung: Das Kit prüft im ersten Wurf keine Workflows.

## 4 Was heute schon ohne App läuft

| Skript | Art | Nutzt `src/shared`? | Doppelung |
|---|---|---|---|
| `.claude/skills/explain-system/diagrams.mjs` | echtes Bündel, eingecheckt, läuft mit bloßem Node | ja: `scripts/diagrams/cli.mjs:7-14` importiert `src/shared/diagrams/…`, `sources.mjs:7-8` den C4-Kern | keine |
| `scripts/dev/wertstrom.mjs` | kein Bündel; Node lädt `.ts` direkt | ja: `scripts/lib/wertstrom.mjs:4-13` importiert `src/shared/workflow/plan-trace.ts`, dasselbe Modul wie die Projektkarte (`src/main/workflow/feature-plans.ts:5-13`) | Ordnergang selbst (`scripts/dev/wertstrom.mjs:21-29`, fest `.scratch`). Und: `plan-trace.ts:171` ist nicht der Parser des Boards. |
| `scripts/dev/ueberblick.mjs` | bündelt bei jedem Aufruf in einen Temp-Ordner (`ueberblick.mjs:11-16`, `bundleProgram` in `scripts/lib/node-sea.mjs:29-51`), braucht `node_modules` | ja: `readTicket`, `featureInfo`, `defaultConfig`, `parseRepoConfig` (`scripts/ueberblick/lesen.ts:8-11`), `columnOf`, `reviewColumn` (`stand.ts:3`), `frontmatterField` und andere (`dokumente.ts:2`) | eigener Ordnergang (`lesen.ts:50-71`), abweichende Regel für Bereiche; Pull Requests kommen von GitHub, nicht aus den Akten |
| `scripts/dev/workflows.mjs` | wie `ueberblick` (`workflows.mjs:10`, `:15`) | ja, aber über `src/main`: `createWorkflowLibrary`, `buildPlan`, `environmentFiles` (`scripts/dev/workflows-command.ts:4-7`), dazu `messagesFor` (`:16`) | keine, aber nicht tragbar: Hauptprozess und Katalog im Bündel, und es schreibt (`veroeffentlichen`) |
| `.claude/skills/claim-pr/pr-record.mjs` | kein Bündel: importiert `../../../scripts/lib/pr-record.mjs` (`:20-33`), das `yaml` aus `node_modules` braucht (`scripts/lib/pr-record.mjs:7`); schreibt (`:65-66`, `:105`) | nein | **zweiter Parser der Akten** |

**Die zwei Doppelungen genau:**

- *Tickets.* `src/shared/workflow/markdown.ts:181` (Board) und `src/shared/workflow/plan-trace.ts:171` (Spur) lesen dieselbe Datei verschieden: Status über `statusLineWord` (`markdown.ts:159`) gegen einen eigenen Ausdruck (`plan-trace.ts:179`), Kriterien über `criteriaOf` in `ticket-body.ts:94` gegen `plan-trace.ts:135`, Belege über `evidence.ts` gegen `isEvidence` (`plan-trace.ts:129`, laut Kommentar „dieselbe Regel … ohne die Prüfung der Bildpfade“). Die App selbst liest jedes Ticket zweimal: `feature-plans.ts:29-31` gibt `ticket.markdown` aus dem Board noch einmal in den Parser der Spur. Antwort auf das Kriterium in Ticket 09: `wertstrom.mjs` und die Projektkarte nutzen dieselbe Funktion; der Parser der Tickets auf dem Board ist eine andere.
- *Akten.* `src/main/pull-requests/records.ts:95` nimmt nur Fassung 2 und 3 und prüft mit Valibot (`:8`), liest YAML ohne Aliase (`:100`) und verlangt, dass der Dateiname zur Kennung passt (`src/main/pull-requests/files.ts:55`). `scripts/lib/pr-record.mjs:352` prüft nichts, hebt Fassung 1 und 2 beim Lesen auf 3 (`migrate`, `:188`) und schneidet die Abschnitte anders (`:360-365` gegen `records.ts:111`). Eine Akte der Fassung 1 ist für das Skript gültig und für die App ungültig.

**Das Muster `diagrams.mjs`:**

- Werkzeug: rolldown über die Node-API, `rolldown({ input: 'scripts/package/diagrams-entry.mjs', platform: 'node' })`, dann `generate({ format: 'esm', codeSplitting: false, minify: true })` (`scripts/diagrams/bundle.mjs:12-14`). Keine eigene Konfigurationsdatei.
- Einstieg: `scripts/package/diagrams-entry.mjs` (10 Zeilen); Schreiben: `scripts/package/diagrams-bundle.mjs` (`npm run diagrams:build`, `package.json:32`).
- Kopfzeile mit Herkunft (`bundle.mjs:7-8`); die Lizenzen der gebündelten Pakete stehen daneben in `LICENSES.txt`, nicht in der Datei.
- Größe: 808 768 Byte (790 KB), minifiziert; enthält `pele` und `valibot`.
- Test: `tests/unit/scripts/diagrams-cli.test.ts:34-36` vergleicht die eingecheckte Datei Byte für Byte mit `bundleDiagrams()`; der Fall ab `:38` kopiert sie in einen Ordner ohne `node_modules` und startet sie dort. Der Kommentar in `bundle.mjs:2` nennt noch `tests/unit/scripts/diagrams-bundle.test.ts`; die Datei gibt es nicht.

Für das Kit ist nur `diagrams.mjs` das Muster. `ueberblick` und `workflows` bündeln zur Laufzeit und brauchen das Repo; `wertstrom` und `pr-record` brauchen Node mit Typen-Entfernung oder `node_modules`.

## 5 Größe des Bündels

Gemessen, je Abfrage allein (minifiziert / lesbar):

| Einstieg | minifiziert | lesbar | Module | Anteil |
|---|---|---|---|---|
| Tickets (`readTicket`, `featureInfo`) | 15,2 KB | 39,8 KB | 10 | `valibot` 17,6, `workflow/` 17,2 |
| Tickets + Board + Blocker | 16,3 KB | 43,3 KB | 11 | |
| Konfiguration (`defaultConfig`, `parseRepoConfig`) | 28,8 KB | 79,0 KB | 30 | `prompts/` 12,2, `template-variables/` 11,0 |
| Akten (`parseRecord`) | 121,0 KB | 259,4 KB | 79 | `yaml` 228,5 lesbar |
| Workflows lesen (`readBpmn`) | 72,5 KB | 164,4 KB | 11 | `@xmldom/xmldom` 133,9 lesbar |
| Agenten (`readProfile`) | 122,3 KB | 274,0 KB | 83 | `yaml` |
| Spur (`readPlan`, `trace`, `report`) | 6,1 KB | 10,7 KB | 2 | |
| `ENVIRONMENT.md` | 116,4 KB | 247,7 KB | 80 | `yaml` |
| **alles zusammen** | **234,4 KB** | **515,3 KB** | 129 | gzip 76,5 / 132,4 KB |
| alles + `validateWorkflow` | 814,2 KB | 1 619,0 KB | 625 | i18n 981,6 lesbar |

Rechnung für „alles zusammen“, lesbar: `yaml` 228,5 + `@xmldom/xmldom` 133,9 + eigener Code 120,1 (49 Module) + `valibot` 32,2 = 515 KB. Minifiziert: `yaml` 110,7 + `@xmldom/xmldom` 57,7 + Rest 66 = 234 KB.

Dazu kommt, was noch nicht existiert: Befehle, Ordnergang und Textausgabe (Vergleich: `scripts/diagrams/cli.mjs` 243 Zeilen, `scripts/ueberblick/ausgabe.ts` und `befehl.ts` zusammen 17 KB) mit etwa 20 KB lesbar und 10 KB minifiziert, und die Lizenztexte von `yaml` (ISC), `@xmldom/xmldom` (MIT) und `valibot` (MIT) mit etwa 3,5 KB.

**Schätzung: rund 250 KB minifiziert, rund 545 KB lesbar.** Das ist ein Drittel von `diagrams.mjs`. Mit 3f sinkt es um etwa 13 KB minifiziert. Die Quelltext-Hüllen als Obergrenze vor dem Wegwerfen ungenutzter Teile: `markdown.ts` 68 KB (10 Dateien), `board.ts` 96 KB (12), `repo-config.ts` 244 KB (46), `records.ts` 18 KB (6) plus `yaml`, `bpmn/index.ts` 19 KB (5) plus `@xmldom/xmldom`, `agent-profiles/markdown.ts` 38 KB (9), `plan-trace.ts` 7,6 KB (1), `environment-file/read.ts` 18 KB (6), `validation.ts` 1 606 KB (554).

Belege zur Reinheit aus dem gemessenen Bündel: Kein Import von `electron` und kein `node:`-Import aus eigenem Code. Der einzige ist `createRequire` aus `node:module`, den rolldown für `yaml` einsetzt (dessen Fassung für Node ruft `require("process")` und `require("buffer")`). Die Browser-Fassung von `yaml` käme ohne aus und ist kleiner (94,9 statt 110,7 KB minifiziert); für ein Skript, das ohnehin mit Node läuft, ist das Geschmack.

## 6 Befehle im ersten Wurf

Aufruf `node <kit> <befehl> [--json]`; ohne `--json` Text, der als Markdown lesbar ist (wie `report` in `scripts/lib/wertstrom.mjs:96`). Exit 0, 1 bei unlesbaren Dateien, 2 bei falschem Aufruf (wie `ueberblick`).

| Befehl | Antwort | Baut auf |
|---|---|---|
| `stand` | Name der Umgebung, Bereiche, Tickets je Spalte, offene Pull Requests je Stufe, Fassung des Kits | alles unten |
| `board [<bereich>] [--spalte <id>]` | Spalten mit ihren Karten, Status immer als Wort | `columnOf`, `countTickets`, `parseRepoConfig` |
| `tickets [<bereich>] [--status <wort>] [--blockiert]` | Liste: Bereich, Nummer, Titel, Status, Spalte | `readTicket` |
| `ticket <bereich>/<nummer>` | Kopf, Kriterien mit Haken und Belegen, Blocker, Verweise | `readTicket`, `openBlockers` |
| `blocker [<bereich>]` | je Ticket die offenen und die fehlenden Abhängigkeiten; je Pull Request seine Blocker | `openBlockers`, `parseRecord` |
| `prs [--stufe <stufe>] [--offen]` | Kennung, Titel, Stufe, Zuweisung, Marker, GitHub-Nummer, Stand des letzten Abgleichs | `parseRecord`, `prStages` |
| `pr <kennung\|nummer>` | eine Akte mit Tickets und Blockern | `parseRecord`, `ticketsIn` |
| `workflows` | Datei, Kennung, Name, Fassung, Entwurf oder veröffentlicht oder archiviert, Grund bei unlesbar | `readBpmn`, 3c |
| `agenten` | Kennung, Name, Anbieter, Modell, Aktivierung laut Profil, Grund bei ungültig | `readProfile`, 3b |
| `spur <plan.md> [--streng]` | wie `npm run wertstrom:spur`: Anforderungen, Tickets, belegte Kriterien, Gates, Lücken | `readPlan`, `trace`, `report` |
| `umgebung` | Felder von `ENVIRONMENT.md` | `readEnvironmentText` |
| `version`, `hilfe` | Fassung und Prüfsumme; Befehle | – |

`--json` gibt je Befehl ein Objekt mit `kit` (Fassung), den Daten, `problems` (Datei und Grund aus einer geschlossenen Menge) und `needsMinimap` (was fehlt und warum).

**Bewusst nicht dabei:**

- Alles Schreibende: Ticket verschieben, Haken setzen, Akte anlegen oder ändern, Workflow veröffentlichen (E68, `zielarchitektur.md:178`).
- Alles mit Zustand außerhalb des Ordners; das Kit nennt es als Wort „Minimap nötig“ (`zielarchitektur.md:740`): Sessions an Tickets (nur die Kennungen aus `sessions:` sind lesbar), Terminals, Autopilot, Harness, Läufe von Workflows, die lokale Board-Konfiguration ohne `.minimap/workflow.json`, Fassungen aus Worktrees und `doneInMain`, Favoriten, Notizen und Freigaben an Pull Requests, Aktivierung und Rechte von Agenten, die Vorgabe-Agenten des Kerns.
- Der lebende Stand von GitHub: Das Kit zeigt, was die Akte beim letzten Abgleich festhielt, mit dessen Datum.
- Die Prüfung von Workflows (`validateWorkflow`, 3g) und Diagramme (dafür gibt es `diagrams.mjs`).
- Der i18n-Katalog (982 KB lesbar). Das Kit braucht eine eigene kleine Wortliste; ob deutsch, englisch oder beides, ist offen.

## 7 Ablageort und die ADRs

**Vorschlag:** eine Datei `.minimap/kit.mjs`. Der Ordner gehört schon Minimap (`workflow.json`, `agents/`, `workflows/`, `pull-requests/`); `.mjs` läuft als ES-Modul, gleich was die `package.json` des Projekts sagt. Die Vorlage liegt eingecheckt im Repo von Minimap (Quellen unter `scripts/projekt-kit/`, Einstieg und Bau unter `scripts/package/`, wie bei den Diagrammen) und muss in die gepackte App, damit Ticket 11 sie schreiben kann; `electron-builder.yml:8-13` nimmt heute nur `out/**` und `packages/extension-api/**` auf.

Gegen ADR `0028` (`docs/adr/0028-eigene-eintraege-in-projektdateien-von-agenten.md`):

| Regel | Kit |
|---|---|
| Nur der eigene Eintrag (`:9`) | erfüllt: eine eigene Datei im eigenen Ordner. Kein Eintrag in `package.json`, `.mcp.json`, `AGENTS.md` oder unter `.claude/`; ein `npm run`-Alias wäre ein Eingriff in fremde Konfiguration. |
| Nur auf Klick, mit Diff (`:10`) | Ticket 11. Ein minifiziertes Bündel ist als Diff eine einzige Zeile von 250 KB. Entweder lesbar ausliefern (545 KB, gepackt rund 135 KB) oder statt des Textes Fassung und Prüfsumme alt gegen neu zeigen. Empfehlung: lesbar, sobald die Pfadkommentare gelöst sind (nächste Zeile); die Datei ist „fremder Code“, den jemand prüfen können soll (E94, `zielarchitektur.md:204`). |
| Nie still überschreiben (`:11`) | Marker in der ersten Zeile (Fassung, Prüfsumme des Rests) und die vier Zustände aus ADR `0035`: nicht eingerichtet, aktuell, veraltet, abweichend. Die Logik dafür gibt es für Skill-Ordner (`src/shared/workflows/skill/install.ts:53`, `:119-127`). |
| Wieder entfernbar (`:12`) | „Entfernen …“ löscht nur eine Datei mit Marker. |
| Ohne Pfad und ohne Geheimnis (`:13`) | Minifiziert enthält das gemessene Gesamtbündel keinen Pfad. **Lesbar nicht:** rolldown setzt vor jedes Modul einen Kommentar mit dessen Pfad relativ zum Einstieg (128 Stellen im Probebündel). In einem Worktree mit verlinktem `node_modules` zeigt er auf den Hauptordner (`// ../../../node_modules/valibot/…`), auf der CI nicht. Wer lesbar ausliefert, muss diese Kommentare entfernen oder vereinheitlichen; sonst verrät die Datei die Ordner des Baurechners, und der Vergleichstest scheitert zwischen Worktree und CI. Ob rolldown dafür einen Schalter hat, habe ich nicht nachgeschlagen. |

Was die ADRs nicht decken:

- ADR `0035` schließt Code ausdrücklich aus („Keine Rechte und kein Code“, „bleibt ein geklontes Repository ein Text“, `docs/adr/0035-eigene-skill-ordner-fuer-workflows.md:13`, `:16`), ADR `0028:14` alles unter `.claude/`. Das Kit ist die erste ausführbare Datei, die Minimap in ein Projekt schreibt. E94 beantwortet das in der Sache (Minimap führt es nie aus, die Doku nennt es fremden Code), aber es steht in keinem ADR. Das braucht einen eigenen ADR über `target-architecture`, bevor Ticket 11 gebaut wird.
- Lizenzen: `yaml` (ISC) und die beiden MIT-Pakete verlangen den Hinweis in jeder Kopie. `diagrams.mjs` legt ihn in eine zweite Datei; bei „eine Datei“ (Ticket 10) gehört er in den Kopf des Kits.
- Linter des Projekts: Eine `.mjs` von einem halben Megabyte in einem Punkt-Ordner kann ESLint oder einen Formatierer des Projekts treffen. Ein Kopf mit `/* eslint-disable */` hilft; ignorieren muss das Projekt selbst.

Gegen ADR `0038` (`docs/adr/0038-environment-md-beschreibt-und-konfiguriert-die-umgebung.md`): Das Kit liest `ENVIRONMENT.md` mit derselben Funktion wie die App und ändert sie nie; ein Verweis auf das Kit im Text der Datei ginge nur über den vorhandenen Weg mit Diff (`:16`). Offen: `backlog` in `ENVIRONMENT.md` und `root` in `.minimap/workflow.json` nennen denselben Ordner an zwei Orten, gegen „Kein zweiter Ablageort für dieselbe Einstellung“ (`:15`). Das Kit sollte dem Board folgen (`root`) und eine Abweichung als Wort melden; welche Quelle gilt, entscheidet der Nutzer.

## Folgetickets (Bereich `geteilte-domaene`)

Blocker für Ticket 10 sind F1 bis F4; F5 ist empfohlen, F6 und F7 nicht nötig. F8 blockiert Ticket 11. „Blocker“ heißt hier: nach der Regel des Plans („aus den reinen Lesefunktionen in `src/shared`“, `zielarchitektur.md:738`), nicht technisch. Der Bündler nimmt `records.ts` und `agent-profiles/markdown.ts` auch aus `src/main`; die Probebündel in Punkt 5 sind so entstanden. F4 blockiert nur, wenn das Kit dieselbe Regel für Bereiche haben soll wie das Board; mit einem eigenen Ordnergang wie in `ueberblick` ginge es ohne. Wer Ticket 10 schneller will, kann F1 bis F3 als Schritte in Ticket 10 ziehen.

**F1 · Akten der Pull Requests rein lesen: `parseRecord` nach `src/shared`.** Schema und Parser ziehen aus `src/main/pull-requests/records.ts` nach `src/shared`; das Leseergebnis trägt Art, Grund und Datum der Blocker und `claim`.
- Kein Modul unter `src/main` enthält mehr das Schema der Akte; `src/main/pull-requests/` importiert den Parser aus `src/shared` (fallow-Grenzen grün).
- Ein Unit-Test unter `tests/unit/shared/` liest Akten der Fassungen 2 und 3 aus `fixtures/` ohne Port und ohne Temp-Ordner; die Tests unter `tests/unit/main/pull-requests/` bleiben grün.
- Ein Test liest dieselben Akten mit `scripts/lib/pr-record.mjs` und dem Parser der App und nennt jede Abweichung (Fassung 1 ist die bekannte); die Entscheidung, ob das Skript auf den Parser der App umzieht, steht im Ticket.
- Überschneidung: Der neue Ort ist eine weitere Datei zu Pull Requests in `src/shared` (heute vier lose: `pull-requests.ts`, `pr-checks.ts`, `pr-dependencies.ts`, `pr-remote.ts`); Ticket 06 des Bereichs entscheidet die Ordnerregel.

**F2 · Agentenprofile rein lesen und auflisten.** `readFrontmatter`, `readProfileDocument`, `readProfile` ziehen nach `src/shared/agent-profiles/`; dazu eine reine Liste aller Profile eines Ordners.
- `src/shared/agent-profiles/` nutzt kein `Buffer`; die Grenze von 64 KiB gilt weiter (Test mit einem Text knapp darüber und knapp darunter, auch mit Umlauten).
- `agentsIn` in `src/main/app/access-parts.ts` und die Inbox nutzen die Funktionen aus `src/shared`; die Tests unter `tests/unit/main/agent-profiles/` und `agent-inbox/` bleiben grün.
- Die Liste gibt je Datei das Profil oder einen Grund aus der geschlossenen Menge, in fester Reihenfolge.

**F3 · Workflows auflisten ohne Port.** `frozenName`, `archived`, `publicationFile`, `summary` und das Lesen einer Datei samt Prüfung der eingefrorenen Fassung ziehen als reine Funktionen nach `src/shared/workflows/`.
- Eine reine Funktion nimmt Dateiname, Text und Prüfsumme und gibt das Dokument oder einen Grund (`xml`, `unsupported`, `invalid`, `integrity`); `createWorkflowLibrary` ruft sie.
- Ein Unit-Test ohne Port deckt Entwurf, veröffentlichte Fassung und eine veröffentlichte Datei mit falschem Namen ab.
- Ein Bündel nur aus dieser Funktion und `readBpmn` bleibt unter 80 KB minifiziert (heute `readBpmn` allein: 72,5 KB).

**F4 · Lesehelfer des Boards aus `write-plan.ts` lösen; ein Ordnergang für alle.** `ticketTarget`, `isFolderName`, `visibleEntries`, `featureShape` ziehen in ein Modul ohne Import des Katalogs; eine reine Funktion bestimmt aus Auflistungen Bereiche und Ticketdateien.
- Ein Bündel, das nur diese Helfer nimmt, enthält kein Modul aus `src/shared/i18n/` (heute 495 Module, 585 KB minifiziert).
- `src/main/workflow/read.ts` und `scripts/ueberblick/lesen.ts` nutzen dieselbe Regel; ein Ordner mit `issues/`, aber ohne `spec.md` zählt in beiden als Bereich (Test).
- `npm run ueberblick` gibt für dieses Repo dieselben Bereiche aus wie das Board.

**F5 · Spur: `trace` nach `src/shared`, ein Ticket-Parser.** Die Lückenregeln ziehen aus `scripts/lib/wertstrom.mjs` nach `src/shared/workflow/`; `plan-trace` liest Status, Kriterien und Belege über den Parser des Boards oder ein Test hält beide gleich.
- `scripts/lib/wertstrom.mjs` enthält nur noch den Bericht; `tests/unit/scripts/wertstrom.test.ts` bleibt grün.
- Ein Test liest jedes Ticket unter `.scratch/` mit beiden Wegen und vergleicht Status, Zahl der Kriterien und Zahl der belegten.
- `npm run wertstrom:spur` läuft weiter; wenn dafür ein Bündel nötig wird, steht das im Ticket.

**F6 · Board-Form der Konfiguration ohne Prompts (nicht nötig, spart Größe).** `parseRepoConfig` für Spalten, Zuordnung, Basisordner und Epics importiert `prompt.ts` nicht mehr.
- Ein Bündel aus `parseRepoConfig` und `defaultConfig` enthält kein Modul aus `src/shared/prompts/` und `src/shared/template-variables/`.
- `.minimap/workflow.json` dieses Repos wird Byte für Byte gleich gelesen und geschrieben wie vorher (vorhandene Tests).
- Überschneidung: Ticket 03 des Bereichs fasst `parsedJson` in `repo-config.ts` an; beide in einer Reihenfolge schneiden.

**F7 · `validateWorkflow` ohne Katalog und Vertrag (nicht nötig, später).** Hängt an F4 und an Ticket 04 des Bereichs.
- Ein Bündel aus `readBpmn` und `validateWorkflow` enthält kein Modul aus `src/shared/i18n/`, `plugins/` und `contract/`.
- `npm run workflows -- pruefen` gibt für die Entwürfe dieses Repos dieselben Befunde wie vorher.

**F8 · Entscheidung und ADR: Minimap schreibt eine ausführbare Datei ins Projekt.** Über `target-architecture`: Ablageort, Marker und Zustände, lesbar oder minifiziert, Lizenzen in der Datei, Sprache der Ausgabe, welche Quelle für den Backlog-Ordner gilt.
- Ein ADR nennt die Ausnahme zu ADR `0028` und `0035` und was unberührt bleibt (`package.json`, `.claude/`, `AGENTS.md`).
- Ticket 10 und 11 nennen den Ablageort und die Form des Markers aus dem ADR.
- `docs/architecture.md:202` („kein Werkzeug ohne die App“) ist nachgeführt.

Zu Ticket 10 selbst, kein eigenes Ticket: Es braucht ein Projekt unter `fixtures/` (es gibt noch keines mit Board, Akten, Workflows und Agenten zusammen), den Test „läuft in einem Ordner ohne `node_modules`“ nach `tests/unit/scripts/diagrams-cli.test.ts:38`, einen Test, dass das Bündel kein Modul aus `src/shared/i18n/` enthält, damit die Größe nicht still auf das Dreifache wächst, und einen, dass es keinen Pfad des Baurechners enthält.

## Nicht vollständig gelesen

- Den Plan `zielarchitektur.md` nur in Ausschnitten: Zeilen 21, 81, 110, 127, 178, 204, 206, 217, 728-742, 801-816, 863, 984-985; Zeile 5 und 399 nur angeschnitten.
- Von `board.ts`, `markdown.ts`, `config.ts`, `validation.ts` und `scripts/lib/pr-record.mjs` die Signaturen, Importe und die zitierten Stellen, nicht jeden Rumpf; `library.ts` bis Zeile 75; von `scripts/ueberblick/` nur `lesen.ts:1-80` und die Importe.
- Tickets 01 bis 08 des Bereichs nur im Kopf (Titel, Auftrag, erste Befunde).
- Nicht geprüft: die Zonen in `.fallowrc.jsonc` für die neuen Orte (dass `src/shared` `yaml` und `@xmldom/xmldom` importieren darf, belegen `environment-file/read.ts:7` und `workflows/bpmn/xml.ts:1`); „Routinen“ unter `.minimap/` (`zielarchitektur.md:734`, im Ordner dieses Repos nicht vorhanden); PR #279 „Agenten nach außen“; ob und wie rolldown die Pfadkommentare im lesbaren Bündel weglässt, und ob es auf Linux und Windows Byte für Byte dasselbe lesbare Bündel erzeugt (für `diagrams.mjs` minifiziert hält der Test das).
- Keine Tests ausgeführt. Die Größen sind Probebündel aus Einstiegen, die nur die genannten Funktionen exportieren; das fertige Kit weicht um den Code der Befehle ab.

## Nachtrag: Stand nach #336

Seit Pull Request #336 kann eine Akte statt `github` den Block `azure_devops` tragen; sie hat dann Fassung 4. Wo oben „GitHub-Nummer“ und „der lebende Stand von GitHub“ steht, gilt die Plattform des Pull Requests. Der Block nennt Repository, Nummer, Zustand, Entwurf und Commit, keine Zeit des Abgleichs, keine Labels und keine Personen. `scripts/lib/pr-record.mjs` übergeht Fassung 4 mit Absicht. Es ziehen nach: geteilte-domaene/12 (Parser) und geteilte-domaene/18 (Ausgabe, M4); bis dahin nennt das Kit eine solche Akte als nicht lesbar (geteilte-domaene/17). Die zwölf Befehle bleiben (E141).

# Befunde: Projekt-Kit vollständig, die Befehle (geteilte-domaene/17)

Geprüft und gegengeprüft am 25. Dezember 2026 durch die Review-Sitzung. Merge `58267f116`, Branch `pr-369/stand`. Kein P0, vier P1. **Behebung:** KIT-3 und KIT-4 behoben mit `de3d09fc5`, nachgeprüft und gegengeprüft (Rest: SPUR-N1 in `projekt-kit-spur.md`, P2); übrige offen. W- und A-Nummern im Text sind die Nummern der beiden Prüfer.

**Kriterien:** 1 ist verfehlt (KIT-1, KIT-3). 2 bis 5 sind belegt: `spur` stimmt an 256 Plänen und Specs mit `wertstrom:spur` überein, das Bündel misst 587 027 Byte. `splice(4)` und die erweiterten Fixtures schwächen keine Prüfung ab. Die Befehle lesen nur und verlassen den Projektordner nicht.

KIT-3 und KIT-4 haben dieselbe Ursache wie SPUR-1 in `projekt-kit-spur.md` und sind mit deren Behebung erledigt, KIT-2 mit der gemeinsamen Behebung aus `projekt-kit-leser.md`, wenn sie auch `src/shared/environment-file/read.ts` erfasst. Danach ist das Bündel neu zu bauen.

## KIT-1. P1 · Akte mit kaputtem YAML (etwa Konfliktmarkern) ist kein Problem, sondern eine falsche Antwort mit Exit 0

**Stelle:** scripts/project-kit/pull-requests.ts:110 (Aufruf parseRecord); Ursache src/shared/pull-request-record.ts:118 (logLevel: 'silent')

**Befund:** Nachgestellt mit dem Bündel: In pr-kasse-1a2b3c4.md der Fixture stehen um `stage` herum Konfliktmarker (`<<<<<<< HEAD`, `=======`, `>>>>>>> main`). `prs` antwortet mit Exit 0 und `problems: []`: „Kasse am Tisch · ohne Stufe · offen · nur im Projekt, nicht bei GitHub“. In --json sind number, claim, branch und syncedAt null und blockers leer, der letzte Abgleich springt auf den 19.12. `blocker` meldet „Blockierte Pull Requests (0)“ statt 1. `pr 12` endet mit Exit 2 und „Den Pull Request #12 gibt es … nicht“. Kriterium 1 verlangt unlesbare Dateien unter `problems` mit Grund; Agentenprofile und ENVIRONMENT.md melden kaputtes YAML als `invalid-frontmatter`. Dass der Parser YAML-Fehler übergeht, ist älter (Kommentar in Ticket 12). Erst dieser Merge macht daraus Aussagen wie „nicht bei GitHub“ und verschluckt Blocker. Kein Test deckt den Fall ab.

**Gegenprüfung** (nachgestellt): Mit dem Bündel nachgestellt: Konfliktmarker um `stage` in pr-kasse-1a2b3c4.md. `prs` endet mit Exit 0 und problems [], Ausgabe „Kasse am Tisch · ohne Stufe · offen · nur im Projekt, nicht bei GitHub“; `blocker` meldet 0 statt 1 Pull Request; `pr 12` endet mit Exit 2. Die Akte ist kein gültiges YAML und fehlt unter problems, das verfehlt Kriterium 1. Das Nachsehen des Parsers ist älter und in der App gewollt, aber erst das Kit macht daraus falsche Aussagen.

**Vorschlag:** Der Parser gibt zurück, dass das YAML Fehler hatte (parseDocument statt parse, `errors` mitgeben). Das Kit nimmt eine solche Akte nicht als gelesen, sondern meldet sie als `invalid-frontmatter`. Die App darf weiter nehmen, was sich lesen ließ. Test mit Konfliktmarkern für prs, pr, stand und blocker.

**Entscheidung der Umbau-Sitzung (25. Dezember 2026):** Der Parser gibt YAML-Fehler mit, das Kit meldet `invalid-frontmatter`, die App bleibt nachsichtig.

## KIT-2. P1 · Die bekannte YAML-Falle bekommt durch das Kit neue Wege: umgebung hängt an rund 1,4 KB, stand und blocker hängen an einer Akte

**Stelle:** src/shared/environment-file/read.ts:49 über scripts/project-kit/commands/environment.ts:72; scripts/project-kit/commands/status.ts:31 und blockers.ts:29

**Befund:** Gleiche Ursache wie die gemeldeten P1 zu 12 und 13 (toJS mit Sammlungen als Schlüssel), aber andere Stellen. (a) ENVIRONMENT.md steht nicht unter den gemeldeten Stellen, nur im Vorschlag zu Akten. Mit `x: ` und 700-mal `{` und `}` lief `umgebung` 94 s auf der ausgelasteten Maschine (26 s Nutzerzeit) und endete mit Exit 0 ohne Problem; mit 400 Paaren 8 s. LIMITS.head (32 KiB) hilft nicht. (b) `stand` und `blocker` lasen vor dem Merge keine Akten. Jetzt hält eine einzige Akte mit 400-mal `{` auch sie auf: `stand` 9 s, bei mehr Ebenen entsprechend länger.

**Gegenprüfung** (nachgestellt): ENVIRONMENT.md mit 400 Paaren (rund 820 Byte): `umgebung` 4,7 s, Exit 0, problems []; mit 200 Paaren 0,26 s. Eine Akte mit 400-mal `{`: `stand` und `blocker` je 4,7 s, Exit 0, problems []. Die Ursache ist bekannt, aber environment-file/read.ts ist dort kein eigener Befund, und stand und blocker lesen Akten erst seit diesem Merge. Das zählt als neuer Weg.

**Vorschlag:** Die laufende Behebung ausdrücklich auch für environment-file/read.ts vornehmen (gemeinsamer Helfer, der Sammlungen als Schlüssel vor toJS ablehnt). Danach das Bündel neu bauen und je einen Test mit Zeitgrenze für `umgebung` und `stand` ergänzen.

## KIT-3. P1 · Eine kurze Zeile in irgendeinem Ticket bringt `spur` für jeden Plan zum Absturz

**Stelle:** src/shared/workflow/plan-trace.ts:148 (idsOf), aufgerufen über scripts/project-kit/commands/trace.ts (board.tickets.map(traceTicket))

**Befund:** idsOf schreibt „A1-A<n>“ ohne Obergrenze aus, und trace.ts ruft traceTicket für alle Tickets auf, auch für solche ohne Link auf den Plan. Probe mit dem Bündel, Node 24, Fixture-Projekt plus arbeit/bestellung/issues/04-x.md ohne Plan-Link, Aufruf `spur arbeit/bestellung/specs/bestellen.md --json`:
- `**Anforderungen:** A1-A9999999999`: nach 0,16 s „RangeError: Invalid array length“ mit Stacktrace, Exit 1, kein JSON
- `A1-A99999999`: 26,6 s, dann „RangeError: Invalid string length“, kein JSON
- `A1-A999999999`: 20,3 s, dann „FATAL ERROR … JavaScript heap out of memory“, SIGABRT
- `A1-A5000000`: 6,9 s
Das verletzt das Kriterium „--json nennt unlesbare Dateien unter problems mit einem Grund aus einer geschlossenen Menge“: Es kommt gar kein JSON, und die schuldige Datei wird nicht genannt. idsOf gab es schon vor dem Merge (Projektkarte, wertstrom:spur). Der Merge bringt die Funktion ins Kit und damit an fremde Klone.

**Gegenprüfung** (nachgestellt): Neues Ticket ohne Plan-Link mit `**Anforderungen:** A1-A9999999999`: `spur … --json` endet mit unbehandeltem „RangeError: Invalid array length“, Exit 1, leere Standardausgabe. Mit A1-A5000000 dauert es 4,1 s. `stand` bleibt bei beiden unter 0,1 s. Kein JSON und kein Grund, das verfehlt Kriterium 1. idsOf ist älter, der Merge ruft es aber für alle Tickets eines fremden Klons auf. Für `Blocked by` gibt es mit MAX_RANGE = 200 schon eine Grenze.

**Vorschlag:** In idsOf dieselbe Grenze wie bei `Blocked by` setzen (MAX_RANGE = 200 in src/shared/workflow/markdown.ts:105) und größere Spannen nicht ausschreiben. In trace.ts zuerst nach dem Plan-Link filtern und erst dann die Anforderungen lesen. Test mit `A1-A9999999999` in einem fremden Ticket.

## KIT-4. P1 · `spur` läuft bei präparierten Tickets superlinear: Plan-Zeile etwa kubisch, offene Kommentare quadratisch

**Stelle:** src/shared/workflow/plan-trace.ts, linkedPlans (Regex `/\]\(<?([^)>#\s]+)[^)]*\)/gu`) und prose, Zeile 69 (`/<!--[\s\S]*?-->/gu`); Aufruf in scripts/project-kit/commands/trace.ts

**Befund:** Gemessen mit dem Bündel, ein zusätzliches Ticket ohne Bezug zum Plan (Grundlaufzeit 0,17 s):
- `Plan: ` und n mal `](a` ohne `)`: 1.500 Byte 0,42 s, 3.000 Byte 1,8 s, 6.000 Byte 10,1 s. Das ist das 5,5-Fache je Verdopplung, bei erlaubten 1 MB.
- Ein einziges `](` mit langem Ziel ohne `)`: 20.000 Zeichen 0,44 s, 80.000 Zeichen 3,7 s
- n mal `<!--` ohne Ende: 80.000 mal 3,6 s, 160.000 mal 23,0 s, 240.000 mal (960 KB) 43,1 s
`stand` bleibt bei denselben Tickets bei 0,11 bis 0,14 s. Der Weg kommt also erst mit `spur` ins Kit. Der Befehl endet mit Exit 0 und leeren problems. Die Regexe gab es schon vor dem Merge; er bringt sie an fremde Klone. Nicht in projekt-kit-leser.md gemeldet.

**Gegenprüfung** (nachgestellt): Nachgemessen: `Plan:` mit `](a`-Folge, 1.500 Byte 0,22 s, 3.000 Byte 1,19 s, also klar überquadratisch. 40.000-mal `<!--` 0,9 s, 80.000-mal 3,5 s, also quadratisch. `stand` bleibt bei den Kommentar-Tickets unter 0,1 s. Die Regexe sind älter, laufen im Kit aber erst seit diesem Merge über fremde Tickets. Gleiche Klasse wie die als P1 bestätigten Befunde Nr. 1 bis 3 der bekannten Liste, andere Ursache als A1.

**Vorschlag:** In linkedPlans das Ziel eindeutig machen, etwa `\]\(<?([^)>#\s]{1,400})(?:[>#\s][^)]{0,400})?\)`, oder die Plan-Zeile vorher kappen. Kommentare mit indexOf durchlaufen und beim ersten Kommentar ohne Ende abbrechen. Test mit wachsender Eingabe.

## KIT-5. P2 · Zeilenumbruch in einem Dateinamen fälscht Abschnitte unter „Nicht lesbar“

**Stelle:** scripts/project-kit/run.ts:87

**Befund:** Der Merge führt text.ts ein, damit Umbrüche aus fremden Daten keine Zeilen vortäuschen. Die Liste der Probleme läuft aber nicht durch listLine. Nachgestellt unter Linux mit der Datei `.minimap/agents/a\n\n## Falsch.md`: `agenten` gibt „- .minimap/agents/a“, eine Leerzeile und „## Falsch.md heißt nicht wie die Kennung darin“ als eigene Überschrift aus. Die Zeile in run.ts ist älter; die neuen Ordner (Akten, Agenten, Workflows) bringen neue Wege dorthin.

**Gegenprüfung** (nachgestellt): Datei mit Umbrüchen im Namen unter .minimap/pull-requests: `prs` gibt „# Alles gut“ und „- x.md ist nicht gültig“ als eigene Zeilen aus. printable lässt \n absichtlich durch, run.ts nutzt für die Problemliste kein listLine. Die Zeile ist älter, die neuen Ordner bringen beliebige Namen dorthin. Nur Linux und macOS.

**Vorschlag:** In run.ts `listLine(`${file} ${problemWords[reason]}`)` verwenden und den Fall in den Test „schreibt jede Angabe in eine Zeile“ aufnehmen (unter Windows überspringen).

## KIT-6. P2 · stand nennt den jüngsten Abgleich einer Akte als letzten Abgleich für alle

**Stelle:** scripts/project-kit/pull-requests.ts:144, ausgegeben in scripts/project-kit/commands/status.ts

**Befund:** An diesem Repository sagt `stand`: „Letzter Abgleich mit GitHub vom 2026-12-25 09:53 UTC“. Nur 3 von 62 Akten tragen den 25.12., 23 stammen vom 21.12. `prs` nennt das Datum je Zeile, `stand` nicht. Dort wirken die Zahlen je Stufe jünger, als sie sind. `syncedAt` in --json hat dieselbe Lücke. Das Kriterium zu `prs` ist davon nicht berührt.

**Gegenprüfung** (nachgestellt): An den Akten dieses Repositorys nachgestellt: `stand` nennt nur 2026-12-25 09:53 UTC. Von 60 offenen Akten tragen 3 dieses Datum, 22 den 21.12. und 10 den 22.12. lastSync nimmt das Maximum. Die Zahlen je Stufe wirken damit jünger, als sie sind. Kein Kriterium verlangt das Datum in `stand`, darum P2.

**Vorschlag:** In `stand` die Spanne nennen, etwa „Akten abgeglichen zwischen 2026-12-21 und 2026-12-25“, und in --json den ältesten Zeitpunkt der offenen Akten mitgeben.

## KIT-7. P2 · Im Windows-Klon mit `autocrlf` gilt jede veröffentlichte Workflow-Fassung als verändert

**Stelle:** scripts/project-kit/commands/workflows.ts (createHash('sha256').update(file.text))

**Befund:** In der Kopie der Fixture die Datei 4b06bcc….published.bpmn auf CRLF gestellt, wie es Git für Windows mit `core.autocrlf=true` und ohne .gitattributes tut. `workflows --json` endet mit 1 und meldet `integrity`; die Fassung fehlt in der Liste. Die Fixture entgeht dem nur, weil dieses Repository `eol=lf` setzt. An anderen Stellen rechnet das Projekt damit: src/shared/project-kit/head.ts:22, src/shared/workflows/skill/document.ts:73. Die Regel stammt aus der App (src/main/workflows/library.ts) und ist nicht neu, trifft hier aber den Hauptzweck des Kits, den frischen Klon.

**Gegenprüfung** (nachgestellt): Kopie der Fixture mit CRLF in der .published.bpmn: `workflows` endet mit 1, meldet „passt nicht zur veröffentlichten Fassung im Namen“, und die Fassung fehlt in der Liste. Die App rechnet genauso (src/main/workflows/library.ts), die Regel ist also älter; der Merge bringt sie in das Kit für frische Klone. Weder docs/workflows.md noch die ADRs nennen das als gewollt, und Kit-Kopf (head.ts) und Skill-Fingerabdruck gleichen CRLF ausdrücklich aus. Trifft nur Projekte ohne eol=lf, und das Kit nennt einen Grund, darum P2.

**Vorschlag:** Passt die Prüfsumme nicht, mit LF statt CRLF noch einmal vergleichen, im Kit und in der App gleich. Test mit einer CRLF-Kopie.

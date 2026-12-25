# Befunde: ECS über Katalog, CLI und MCP (studio-ecs/33, 35, Agenten-API 1.2)

Geprüft und gegengeprüft am 25. Dezember 2026 durch die Review-Sitzung. Merges `eda3a14d4`, `eecbab1fc`, Commit `1c96c3755`, Branch `pr-369/stand`. Kein P0, zwei P1. **Behebung:** `228ab20cb`, siehe Nachprüfung am Ende; ECS-5 offen. W- und A-Nummern im Text sind die Nummern der beiden Prüfer.

**Kriterien:** studio-ecs/33: 1 und 2 belegt, 3 wartet auf Commit und CI-Lauf. studio-ecs/35: 1 verfehlt in der JSON-Form (ECS-1), 2 teilweise (Abos gibt es erst mit agenten-zugriff/38 und 42), 3 wartet auf Commit und CI-Lauf. 200 betroffene Tests sind grün, keine `expect(`-Zeile ist geschwächt.

## ECS-1. P1 · `minimap ecs` geht in der JSON-Form sowie mit `explain` und `replay` weiter am Tor vorbei, auch mit Token

**Stelle:** src/main/app/minimap-cli.ts:77-89 (isPublicEcs); ebenso src/shared/studio/studio-mcp.ts:29-44 und src/main/index.ts:11-17

**Befund:** Abweichung 2 des Bauauftrags: Ein Gesicht ruft den Fachdienst direkt statt durch das Tor. A3 lässt nur `serve`, `autopilot`, `stop`, `token …` und die Rückfrage zur Stufe als Ausnahme zu; E31: „Einen Zugriff am Tor vorbei gibt es nicht.“ Ticket 35 verlangt „alle ECS-Befehle und MCP-Werkzeuge aus dem Katalog“. Zeile 793 des Plans nennt genau diesen Weg und weist seine Behebung 33 und 35 zu; design-studio/33 setzt sie voraus („`minimap ecs …` ruft sie nicht mehr direkt (studio-ecs/33, 35)“).

Nachgestellt mit einer Tür, die immer `app-not-running` gibt, und gesetztem MINIMAP_AGENT_TOKEN:
- `ecs inspect '{"id":"studio:model"}'` ergibt `{"reason":"invalid"}`, Exit 1. Dieselbe Eingabe ist über `--id` oder das Werkzeug `ecs_inspect` gültig.
- `ecs edit '{"expectedRevision":0,"gap":32}'` ergibt `ok:true`, Exit 0, ohne die App zu fragen und ohne zu speichern. `ecs edit --expected … --gap 32` speichert dagegen durch das Tor.

Derselbe Befehl hat also je nach Schreibweise eine andere Wirkung, andere Rechte und andere Exitcodes, für denselben Aufrufer. Der Test zementiert das (face-parity.test.ts, „die öffentliche Form bleibt“). Kein Datenleck: Die öffentliche Form liest nur mitgelieferte und übergebene Daten. Der Weg bestand vor dem Merge; Ticket 35 sollte ihn ablösen und hat ihn als zweite Form festgeschrieben.

**Gegenprüfung** (nachgestellt): Nachgestellt mit runMinimapCli, Attrappe der Tür und gesetztem MINIMAP_AGENT_TOKEN. `ecs edit '{"expectedRevision":0,"gap":32}'` endet mit Exit 0, ohne die Tür zu fragen (0 Anfragen). `ecs edit --expected null --gap 32 --json` fragt die Tür. `ecs inspect '{"id":"studio:model"}'` ergibt `invalid`, Exit 1, ohne Tür; `explain` mit Token fragt sie auch nicht.
Widerlegungsversuche:
- Der Weg liest nur mitgelieferte und übergebene Daten, also kein P0.
- Er bestand vor dem Merge und steht offen im Howto.
- Ticket 33 begrenzt den Katalog auf vier Verben; `explain` und `replay` für sich sind darum der schwächere Teil.
Trotzdem P1: A3 zählt seine Ausnahmen abschließend auf, und ecs ist nicht dabei. Der Plan (Zeile 793) nennt genau diesen Weg und weist ihn 33 und 35 zu. Ticket 35 verlangt „alle ECS-Befehle“ aus dem Katalog. design-studio/33 (Zeile 31) setzt voraus, dass `minimap ecs …` die Operationen nicht mehr direkt ruft. Auch der Aufruf ohne Token und Argument geht weiter daran vorbei.

**Vorschlag:** In `minimap` für die vier Katalogverben auch ein JSON-Argument als Eingabe der Katalogoperation lesen und durch das Tor schicken. `explain` und `replay` als lesende Operationen in den Katalog nehmen oder mit einer Entscheidung im Plan als Ausnahme führen. Den Bruch in docs/breaking-changes.md nennen.

## ECS-2. P1 · Das geänderte Verhalten von `minimap ecs` in Sessions mit Token fehlt in docs/breaking-changes.md

**Stelle:** docs/breaking-changes.md (kein Eintrag, die Datei ist in keinem der drei Commits geändert); Verhalten in src/main/app/minimap-cli.ts:77-81

**Befund:** Der Kopf der Datei verlangt für Namen „in Skripten von Nutzern“ einen Eintrag mit Grund und Weg. Der Wechsel steht nur in docs/howto/ecs-cli-mcp.md. Betroffen sind `list`, `inspect`, `edit` und `simulate` ohne Argument, nicht nur `inspect`. Mit Token ändert sich:
- Die laufende App ist nötig, für `inspect` zusätzlich die Stufe „Sehen“.
- Ohne `--json` fällt die Hülle `{ok,result}` weg; Gründe stehen als Text auf stderr statt als JSON auf stdout.
- Der Exitcode ist 2, 3, 5 oder 6 statt 1.

Nachgestellt: `ecs list` ohne Token ergibt JSON und Exit 0. Mit Token und ohne App ist stdout leer, stderr sagt „Minimap läuft nicht (app-not-running)“, Exit 5. Ein Skript, das in einem Minimap-Terminal läuft (dort ist das Token gesetzt), bricht so ohne eigenes Zutun. Abweichung 11 nennt still geändertes Verhalten.

**Gegenprüfung** (nachgestellt): docs/breaking-changes.md hat keinen Eintrag zu `minimap ecs`; keiner der drei Commits ändert die Datei. Ihr Kopf verlangt ihn für Namen „in Skripten von Nutzern“. Nachgestellt ohne laufende App:
- `list` und `inspect` ohne Token: Exit 0 mit JSON. Mit Token: Exit 5, stdout leer.
- `edit` ohne Argument: vorher Exit 1 mit JSON-Grund, mit Token Exit 2 und Text auf stderr. `simulate` ohne Argument endet mit Token ebenso.
Auf origin/main ging jedes `ecs` an ecsCli, das Verhalten ist also durch den Merge neu. Der Satz im Howto nennt nur `inspect` und ersetzt den Eintrag nicht. Einschränkung: `edit` und `simulate` ohne Argument waren schon vorher Fehler, dort ändern sich nur Form und Exitcode.

**Vorschlag:** Einen Eintrag ergänzen: Fassung 1.2 mit den vier Operationen, das neue Verhalten aller vier Verben ohne Argument bei gesetztem Token, neue Exitcodes und Ausgabeform, und der Weg für Skripte.

## ECS-3. P2 · `ecs.list` und `ecs.simulate` gelten als „ohne App möglich“, antworten durch den Katalog aber `app-not-running`

**Stelle:** src/shared/agent-api/operations/ecs.ts:34-45 und 82-95 (needsApp: false); src/main/app/minimap-cli.ts:102-103; docs/howto/ecs-cli-mcp.md, Tabelle „Ohne App möglich“

**Befund:** Nachgestellt ohne laufende App: `minimap ecs simulate --top 95 --second null --keyed`, das Beispiel aus dem Howto, ergibt Exit 5 und `app-not-running`. Dasselbe gilt für `ecs list` mit Token. Die Tabelle des Howto sagt für beide „ja“. Der Kopf von minimap-cli.ts räumt ein, dass `local` heute nicht gesetzt ist; das Howto sagt es nicht.

**Gegenprüfung** (nachgestellt): Nachgestellt: `ecs simulate --top 95 --second null --keyed`, das Beispiel aus dem Howto, ergibt ohne App Exit 5 und `app-not-running`, auch ohne Token. `ecs list` mit Token ebenso. Die Tabelle im Howto sagt für beide „Ohne App möglich: ja“. Der Kopf von minimap-cli.ts nennt die Lücke, das Howto nur unter „Grenzen“ allgemein und ohne Bezug zur Spalte.

**Vorschlag:** Für die beiden Operationen `local` mit dem vorhandenen Auswerter setzen, sobald feststeht, dass das am Tor vorbei erlaubt ist (siehe Fragen). Sonst die Spalte im Howto auf den Ist-Stand bringen: „heute nein, das Programm fragt immer die App“.

## ECS-4. P2 · docs/architecture.md beschreibt die Projektintegration des ECS im Abschnitt zum öffentlichen Katalog noch als künftig

**Stelle:** docs/architecture.md:253

**Befund:** „Die API hat weder Datei- noch Fensterzugriff. Für die spätere Projektintegration über #280 muss die Zugriffsprüfung vor dem Handler liegen.“ Seit dem Merge ist die Integration da: `ecs.inspect` liest und `ecs.edit` schreibt das Produktmodell durch das Tor. Der Merge hat nur Zeile 447 derselben Datei nachgeführt; die beiden Stellen widersprechen sich.

**Gegenprüfung** (am Code, nicht nachgestellt): Am Text geprüft: docs/architecture.md:253 nennt die Projektintegration über #280 weiter „spätere“ und sagt, die API habe keinen Dateizugriff. Zeile 447 beschreibt die vier Operationen samt Produktmodell als vorhanden. Der Merge eda3a14d4 hat in der Datei nur eine Zeile geändert. Für die öffentliche Form bleibt der Absatz sachlich richtig; veraltet ist der Satz zur künftigen Integration. Kleiner Dokumentfehler.

**Vorschlag:** Den Absatz auf den Ist-Stand bringen und auf den Abschnitt „Katalog, Register und Gesichter der Agenten-API“ verweisen.

## ECS-5. P2 · Ein präpariertes Produktmodell unter 1 MB blockiert den Hauptprozess je Aufruf für Sekunden (quadratische Laufzeit, geerbt)

**Stelle:** src/main/studio/ecs-model.ts:25-38; Ursache in src/shared/studio/ecs-objects.ts:78 (`nameIssue`) und src/shared/studio/product-definitions.ts:100 (`blockedIds`)

**Befund:** Gemessen mit echten Dateien. Je Typ und Feld läuft `nameIssue` über alle anderen und ruft dabei `trim().toLowerCase()`.

| Typen | Datei | Lesen | `setGap` |
| --- | --- | --- | --- |
| 500 | 110 kB | 15 ms | 70 ms |
| 1000 | 219 kB | 55 ms | 274 ms |
| 2000 | 439 kB | 199 ms | 886 ms |
| 4000 | 879 kB | 711 ms | 3560 ms |

Felder eines Typs verhalten sich gleich: 4000 Felder brauchen 669 ms und 3173 ms. Bei 3000 Typen mit langen Titeln stand die Ereignisschleife 2,5 s am Stück. Der 4000er-Lauf endet nach 3,5 s sogar mit `full`, also ohne Wirkung.
Der Leser ist älter als der Merge. Neu ist zweierlei: Ein Agent kann ihn beliebig oft auslösen (`ecs.inspect` ab „Sehen“, auch ohne offenes Studio), und `setGap` liest das Modell vor `save` zusätzlich und projiziert es mehrfach. Die Datei kommt aus dem Projektordner und ist damit fremd.

**Gegenprüfung** (nachgestellt): Neu gemessen mit echten Dateien (Lesen / setGap):
- 1000 Typen: 47 / 207 ms
- 2000 Typen: 161 / 748 ms
- 4000 Typen (879 kB): 616 / 2889 ms, Ende mit `full`
- 4000 Felder: 622 / 2398 ms
Das Wachstum ist etwa quadratisch und passt zu `nameIssue` je Zeile über alle Zeilen in `blockedIds`. Der Leser ist älter als der Merge. Der Merge berührt ihn, weil ein Agent ihn jetzt über `ecs.inspect` und `ecs.edit` auslösen kann. Die Grenze von 1 MB deckelt die Dauer auf Sekunden, und es braucht ein präpariertes Modell. Darum P2.

**Vorschlag:** In `blockedIds` und `validModel` die normalisierten Titel einmal je Liste in einer Map zählen, die Typ-IDs in einem Set und die Einträge nach ID in einer Map halten. Dazu ein Test mit wachsender Eingabe.

## ECS-6. P2 · `ecs.edit` kann die Historie des Modells dauerhaft füllen, danach speichert auch der Mensch nichts mehr

**Stelle:** src/main/studio/ecs-model.ts:33-37; src/main/studio/ecs-revisions.ts:11 und :63

**Befund:** Jede Änderung des Abstands hängt das ganze Dokument als neue Revision an. Die Datei ist auf 1 MB begrenzt, und alte Revisionen fallen nie weg. Gemessen mit abwechselnd gap 40 und 41 bis zum Grund `full`:
- leeres Modell: 2071 Änderungen in 47 s
- 20 kB Inhalt: 49 Änderungen
- 100 kB Inhalt: 10 Änderungen
- 300 kB Inhalt: 4 Änderungen
Danach endet auch das Speichern im Studio mit `full`, denn es ist derselbe Schreibweg. Das Wachstum gab es vorher schon. Neu ist, dass ein Agent mit „Steuern“ es in einer Schleife auslösen kann, etwa beim Durchprobieren von Abständen.

**Gegenprüfung** (nachgestellt): Nachgestellt, Zahl der Änderungen bis `full`: leeres Modell 2071 (43 s), 20 kB Inhalt 49, 100 kB 10, 300 kB 4. Jede Änderung hängt das ganze Dokument als Revision an, und in createEcsRevisions fällt keine alte weg. Das Studio speichert über denselben Weg (productModel) und bekommt danach auch `full`. Die Grenze gab es vorher; neu ist der Agent als Auslöser. Kein Datenverlust, der gespeicherte Stand bleibt lesbar, und die Stufe „Steuern“ ist nötig. Darum P2.

**Vorschlag:** Für Agenten vor der Grenze einen Rest freihalten (`model-full` früher geben), sodass dem Menschen Platz bleibt. Oder alte, nicht aktive Revisionen verdichten. Mindestens in Howto und Beschreibung der Operation nennen und `ecs_simulate` zum Ausprobieren empfehlen.

## ECS-7. P2 · Schreibt ein Agent bei offenem Studio, lässt sich der ungespeicherte Entwurf nur noch verwerfen

**Stelle:** src/main/studio/ecs-model.ts:37; src/renderer/src/components/studio/model/ProductStudio.vue:87; src/renderer/src/composables/use-product-document.ts:59 und :65

**Befund:** Am Code gelesen, nicht im Fenster geprüft. Die Fassungsprüfung hält: Von 30 gleichzeitigen `setGap` auf demselben Stand gelang genau eines, 29 endeten mit `conflict`. Still überschrieben wird also nichts.
Das offene Studio erfährt aber nichts von der Änderung des Agenten. Ändert der Mensch gerade Objekte und der Agent nur den Abstand, endet das nächste Speichern mit `conflict`. Danach ist `canSave` falsch, und der einzige Ausweg ist „Gespeicherten Stand laden“. `load` setzt `draft.value = data.model` und leert den Rückgängig-Stapel.
Den Konflikt gab es schon bei einem zweiten Fenster oder einer fremden Dateiänderung. Mit dem Merge löst ihn erstmals ein Agent aus, der im Hintergrund ein anderes Feld ändert. Tests und Howto erwähnen den Fall nicht.

**Gegenprüfung** (nachgestellt): Mit useProductDocument und einem nachgebauten Store nachgestellt, nicht im Fenster. Ändert ein anderer Schreiber den Stand, endet `save` mit `conflict`, der Entwurf bleibt erhalten. Ein zweites `save` scheitert wieder, weil die Basis auf Revision 1 bleibt. `load` ersetzt den Entwurf und leert den Rückgängig-Stapel. ProductStudio.vue:87 sperrt Speichern bei `conflict`, der Hinweis bietet nur das Neuladen an. Kein P0: Nichts wird still überschrieben (im Wettlauf gelang 1 von 30, der Rest `conflict`), und verworfen wird erst auf Klick. Das Konfliktverhalten ist geerbt; der Agent als Auslöser im Hintergrund ist neu.

**Vorschlag:** Bei `conflict` den neuen Stand als Basis laden und den Entwurf behalten, wenn sich nur `copy` unterscheidet. Oder das Studio nach einer Agentenänderung benachrichtigen. Mindestens als Grenze in der Howto nennen und ein Folgeticket anlegen.

## Widerlegt

- Der Prüfweg nennt weder Stand noch Ergebnis. Die Beobachtung stimmt: Commit und Laufergebnis fehlen. Ein Mangel des Pakets ist das aber nicht. Nach dem Bauauftrag (Ablauf je Paket, Schritte 1 und 8) setzt der Schreiber keinen Haken, und der Orchestrator trägt den Commit des grünen CI-Laufs erst danach als Beleg ein. Beide Kriterien sind offen und nicht als erfüllt behauptet. Prüfweg und Grenzen stehen im Howto, dazu das Teilergebnis der Probe unter Linux. Der Rest ist der vorgesehene nächste Schritt.

## Antworten der Umbau-Sitzung (25. Dezember 2026)

1. **ECS-1:** Alles geht durchs Tor (A3, E31, Plan Zeile 793). Das JSON-Argument wird eine andere Schreibweise der Eingabe im Katalog, `explain` und `replay` werden lesende Operationen (`view`), der Bruch steht in `docs/breaking-changes.md`. Eine Ausnahme könnte nur der Nutzer verlangen.
2. **ECS-3:** `ecs.list` und `ecs.simulate` antworten nicht ohne App; `app-not-running` bleibt, das Howto wird berichtigt.
3. Die gleichnamigen `ecs_*`-Werkzeuge am Server `studio` bleiben bis #351 als bekannte Grenze, dann entfällt der Server.
4. Offen, gehört zu design-studio/33 (M4): ob `load` und `save` oder das hier gebaute Paar bleibt.

Kriterium 2 von Ticket 35 gilt als nicht belegt, bis agenten-zugriff/38 und 42 gebaut sind.

## Nachprüfung der Behebung (25. Dezember 2026)

Geprüft und gegengeprüft auf `26806d1f6`, gemergt mit `228ab20cb` (dort eine Zeile mehr in `docs/breaking-changes.md` aus einem anderen Paket). **ECS-1 und ECS-2 sind weg**, ebenso ECS-3, 4 und 6 im verlangten Umfang. Bei ECS-7 steht die Grenze im Howto, das Folgeticket fehlt (ECS-N2).

- Alle sechs Verben gehen in jeder Schreibweise durch die Tür, mit und ohne Token, auch über `src/main/index.ts`. Am Tor vorbei bleiben nur die `ecs_*`-Werkzeuge am Server `studio` (bis #351 entschieden).
- Das JSON-Argument gilt für jede Operation des Katalogs und bricht kein anderes Kommando; Positionsargumente gab es nicht.
- Geänderte `expect(`-Zeilen sind durch die Entscheidung zu ECS-1 gedeckt, der Ersatz ist strenger.
- Nicht geprüft: Typecheck und fallow durch die Prüfer, Windows, macOS, die gebaute App.

### ECS-N1. P2 · Das Programm der App mit `ecs` bricht unter Linux ohne Display ab, statt zu antworten

**Stelle:** `src/main/index.ts:10-18`; `docs/breaking-changes.md`, Eintrag zu `minimap ecs`; `docs/howto/ecs-cli-mcp.md`, „Über CLI und MCP“

**Befund:** Nachgestellt mit der echten `src/main/index.ts` beider Stände in Electron, nicht mit der gebauten App. Ohne `DISPLAY` gab der alte Stand in 5 von 5 Läufen eine Antwort. Der neue endet in 8 von 8 Läufen mit Exit 1 und leerem stdout. Die Anfrage erreicht die App trotzdem: Ein `edit` kann also gespeichert haben, ohne dass der Aufrufer es erfährt (aus der Zählung der Anfragen geschlossen, nicht mit `edit` probiert). Mit Display fährt Electron neben der laufenden App ganz hoch. Das Programm `minimap` ist nicht betroffen.

**Vorschlag:** In Howto und `breaking-changes.md` für Linux ohne Display das Programm `minimap` oder `--ozone-platform=headless` nennen; mit dem Schalter kommt der richtige Grund. Die Vorbereitung wie bei `autopilot` allein behebt den Abbruch nicht (5 von 5 Läufen scheitern weiter).

### ECS-N2. P2 · Zu ECS-7 fehlt das Folgeticket, der Kommentar in Ticket 35 sagt „behoben“

**Stelle:** `.scratch/studio-ecs/issues/35-cli-mcp.md`, letzter Kommentar

**Vorschlag:** „Als Grenze dokumentiert“ statt „behoben“ schreiben und ein Folgeticket unter `.scratch/studio-ecs/issues/` für den Konflikt mit dem ungespeicherten Entwurf anlegen, im Howto verlinkt.

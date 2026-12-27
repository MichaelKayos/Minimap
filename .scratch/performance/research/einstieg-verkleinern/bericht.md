# Einstieg der Oberfläche verkleinern

Recherche vom 24. Dezember 2026, gemessen auf `origin/main` (`11af27697`), Windows x64. Kein Produktcode wurde geändert; alle Versuche sind zurückgenommen.

## Ergebnis

1. **Die Texte sind der Einstieg.** 73 % der Bytes sind Kataloge, beide Sprachen vollständig. Die Startseite braucht davon rund ein Sechstel.
2. **Empfehlung: die Texte nach Zeitpunkt teilen.** Die Texte der Startseite bleiben im Einstieg, der Rest lädt mit der ersten nachgeladenen Ansicht. Im Versuch sank `eagerBytes` von 992.189 auf 392.690 (−60 %). Rund fünf Sechstel der Texte verlassen den Einstieg, und neue Texte eines Bereichs vergrößern ihn nicht mehr. Texte der Startseite (Sandboxes, Konten, Titelzeile) zählen weiter.
3. **Sofort: das Budget in Stufen von 25.000 führen.** Aus den 13 Commits, die den Wert seit dem 21. Dezember änderten, wären drei Stufenwechsel geworden.
4. **Schneller wird der Start dadurch nicht messbar.** In acht Runden im Wechsel war keine Variante schneller, beide lagen eher zurück; der Rechner war dafür aber zu stark belastet. Der Grund für den Umbau ist weniger Reibung, nicht Startzeit.
5. **PR 333 kann seine Anhebung wahrscheinlich zurücknehmen, mit rund 3.400 Bytes Luft:** Die Texte des Workflow-Skills liegen im Einstieg, obwohl sie nur ein einziges, nachgeladenes Modul liest. Auslagern spart auf `main` gemessen 11.600 Bytes.

## Woraus der Einstieg besteht

`eagerBytes` ist 992.189, die Grenze 992.640. Auf `main` sind also noch **451 Bytes** frei. Gepackt (gzip) sind es rund 326 KB; die App lädt aber ungepackt von der Platte.

Die Zerlegung ordnet jedes Byte des minifizierten Codes über die Source Map seiner Quelldatei zu. Ihre Summe ist 993.914, 1.725 Bytes mehr als `eagerBytes`. Vermutlich misst der Bericht, bevor Vite die Dateien fertig schreibt; geprüft habe ich das nicht.

| Posten | Bytes | Anteil |
| --- | ---: | ---: |
| Texte Deutsch | 381.484 | 38,4 % |
| Texte Englisch | 347.802 | 35,0 % |
| Pakete | 141.562 | 14,2 % |
| `src/shared` ohne Texte | rund 56.600 | 5,7 % |
| `src/renderer` | 49.294 | 5,0 % |
| ohne Quelle in der Source Map | 17.195 | 1,7 % |

- **Pakete:** `@vue/runtime-core` 66.560, `@vue/runtime-dom` 25.700, `valibot` 19.271, `@vue/reactivity` 18.305, `pinia` 7.247, `@vue/shared` 4.479.
- **`src/shared` ohne Texte:** Daten der Erweiterungen 13.203, `commands.ts` 7.481, `workflow/` 5.500, `app-menu-commands.ts` 5.057, `sessions/` 3.953, `settings.ts` 3.522.
- **`src/renderer`:** Komponenten der Startseite 9.205, Composables 9.064, Stores 8.027.

Die größten Texte (beide Sprachen zusammen):

| Bereich | Bytes |
| --- | ---: |
| `workflow/` (Board, Einstellungen, Dialoge, Ticket …) | 106.786 |
| `interactions` | 57.752 |
| `studio` | 50.888 |
| Arbeitsstände (`work-context-catalog`) | 43.144 |
| `files` | 31.867 |
| `nativeChat` | 20.644 |
| `inbox` | 20.477 |

Diese Bereiche enthalten auch eingebundene Unterdateien; einzelne Dateien können in zwei Bereichen zählen.

### Zwei Importketten

Beide müssen getrennt werden, sonst bleibt ein Teil der Texte im Einstieg.

- **Kern**, rund 543 KB: `main.ts` → `use-follow-language.ts` → `use-i18n.ts` → `shared/i18n/index.ts` → `de/index.ts` und `en/index.ts`.
- **Erweiterungen**, rund 213 KB: `App.vue` → `use-keys.ts` → `shared/commands.ts` → `shared/plugins/index.ts` → `messages: { de, en }` jeder Erweiterung. Größte: `interactions` 63 KB, `design-studio` 52 KB, `inbox` 43 KB, `git` 26 KB.

Rund 26 KB hängen an beiden Ketten.

`valibot` kommt über `stores/settings.ts` → `shared/settings.ts` herein, dazu über viele weitere Module mit Schemas.

## Wie das Budget wuchs

| Datum | `eagerBytes` im Budget | Anlass |
| --- | ---: | --- |
| 10.12. | 834.412 | Startseite und Umgebung laden nach (performance/04) |
| 10.12. | 872.912 | Startseite wieder im Einstieg |
| 21.12. | 874.600 | Ereignisse und Git |
| 23.12. | 893.000 | Sandboxes, Tabs, agent-harness (fünf Anhebungen) |
| 24.12. | 902.400 | Konten, Whiteboard, Projektgrund (sieben Commits) |

- Seit dem 21. Dezember änderten 13 Commits den Wert, zusammen um 29.488 Bytes. Mehrere nennen ausdrücklich Texte in zwei Sprachen, andere nur den Merge von `main`.
- **Konflikte:** In der Historie von `main` änderten seit dem 20. Dezember bei 3 von 499 Merges beide Seiten die Datei (`d91e44b00`, `9bc1e1676`, `cd0204491`). Auf PR 333 waren es allein 4 Merges, bei 8 Commits an der Datei. Der Konflikt trifft also vor allem langlebige Branches, die selbst anheben, nicht jeden Merge.
- **Das Budget hat den eigentlichen Umbruch verdeckt.** Am 10. Dezember waren die Kataloge im Quelltext 203 KB groß, heute sind es 1,2 MB (ein Teil lädt nach). performance/04 nannte damals etwa 150 KB Texte im gebauten Einstieg. Daraus folgt gerechnet: Der übrige Code schrumpfte von rund 720 auf rund 263 KB, und die Texte füllten den freien Platz. Der Wert wurde nie gesenkt, darum fiel es nicht auf.

**Zur Entscheidung vom 10. Dezember** (performance/04): Die zweite Sprache nachzuladen wurde abgelehnt, weil es nur rund 75 KB brächte. Heute sind es 348 KB. Die Grundlage der Entscheidung gilt nicht mehr.

## Die Wege im Vergleich

„Gemessen“ heißt: echter Build mit einem Wegwerfversuch.

| Weg | `eagerBytes` | Beleg | Aufwand | Risiko |
| --- | ---: | --- | --- | --- |
| **A. Texte nach Zeitpunkt teilen** (Startseite im Einstieg, Rest nachladen) | 392.690 (−599.499) | gemessen | mittel bis groß | mittel |
| **B. Nur die gewählte Sprache laden** | 272.975, tatsächlich vor dem ersten Bild rund 652.000 (−340.000) | gemessen | mittel | mittel |
| **A und B zusammen** | rund 333.000 | geschätzt | groß | mittel |
| **C. Einzelne Bereiche auslagern**, Beispiel Workflow-Skill | 980.589 (−11.600) | gemessen | klein je Bereich | klein |
| **D. Vue ohne Options-API** (`__VUE_OPTIONS_API__`) | 988.100 (−4.089) | gemessen | klein | mittel: Pakete wie `@xyflow/vue` ungeprüft |
| **E. Schemas (`valibot`) aus dem Einstieg** | höchstens −19.271 | Obergrenze aus der Zerlegung | groß, viele Importeure | mittel |
| **F. Weitere Komponenten und Stores hinter `import()`** | höchstens −49.294, realistisch wenige KB | Obergrenze aus der Zerlegung | mittel | Startseite wird zerlegt |

Der Code ist bereits minifiziert (`minify: 'oxc'`). Einen anderen Minifizierer habe ich nicht gemessen. Tree-Shaking hilft bei Texten nicht: Der Katalog ist ein Objekt, dessen Einträge zur Laufzeit gelesen werden.

### Warum A vor B

- B senkt die Zahl stärker, als es hilft. Die gewählte Sprache muss vor dem ersten Bild da sein, liegt aber hinter `import()` und zählt deshalb nicht mit. Wird B gebaut, muss der Bericht diese Datei mitzählen.
- Bei B wächst der Start mit jedem neuen Text weiter, nur halb so schnell. Bei A wächst er nur mit Texten der Startseite.
- A braucht keinen asynchronen Schritt vor dem ersten Bild.

### So war der Versuch A gebaut

- Im Einstieg blieben je Sprache `documents` und diese 17 Schlüssel: `status`, `start`, `failures`, `environment`, `sessionDialogs`, `search`, `mcpServer`, `whiteboard`, `sandbox`, `accounts`, `menu`, `providerSettings`, `language`, `setup`, `dialogs`, `startupPortInUse`, `startupPortInUseDetail`. Zusammen sind das rund 120 KB für **beide** Sprachen.
- Der ganze Katalog je Sprache lag hinter `import()`. Jeder `import()` einer Komponente in `App.vue` wartete darauf.
- Die Texte der Erweiterungen kamen aus eigenen Modulen statt aus `messages` in `plugins/<id>/index.ts`.
- Umgeschrieben hat das ein Vite-Plugin beim Bauen, nur für die Oberfläche.

### Worauf A achten muss

- **Typen:** `m()` und `useMessages()` versprechen heute den ganzen Katalog. Vor dem Nachladen fehlt der Rest. Code im Einstieg braucht einen eigenen Zugang mit dem kleineren Typ, und eine Regel (fallow-Zone oder Bericht) muss ihn erzwingen. Sonst fehlt ein Text erst zur Laufzeit.
- **Jede nachgeladene Ansicht** in `App.vue` wartet auf den Rest: Umgebung, Suche, Tastenkürzel, Whiteboard, Dialoge. Fehlschläge beim Laden brauchen denselben Weg wie heute bei `EnvironmentView`.
- **`GitRequirement` nicht an den Rest binden:** `App.vue` zeigt es auch auf der Startseite. Im Versuch lud der Rest deshalb gleich nach dem Einhängen statt erst mit der Umgebung. Es soll mit den Texten der Startseite auskommen.
- **Sprachwechsel zur Laufzeit:** Erst den Rest der neuen Sprache laden, dann umschalten. `setLanguage` wird dafür asynchron.
- **Hauptprozess und Tests** lesen synchron, teils auf Modulebene (`agent-inbox/handoff.ts`). Sie brauchen weiter einen Einstieg, der beide Kataloge vollständig lädt.
- **Geteilter Code in der Oberfläche** liest teils eine andere als die gewählte Sprache (`builtin-templates.ts`, `review-write.ts`, `workflows/skill`). Er muss sie ausdrücklich anfordern.
- **Erweiterungen:** `messages` muss aus den Daten der Erweiterung in eine eigene Liste, so wie der Vertrag schon in `plugins/contracts.ts` steht. `extensions/core-entries.ts` liest Namen in beiden Sprachen und braucht dafür einen eigenen Weg.
- **Falle beim Bündeln:** Ein ungenutzter Import genügt, damit Rolldown ein Textmodul in den Einstieg legt. Mein erster Versuch blieb deshalb bei 811.182 Bytes. Eine Liste erlaubter Textmodule im Einstieg fängt das ab.

**Grenze des Versuchs:** Die Startseite startete und meldete `usable`, ohne Fehlerzeile im Protokoll. Umgebung, Sprachwechsel, Typprüfung und Tests habe ich mit dem Umbau nicht geprüft.

### Nebenbefund: der Arbeits-Thread der Vorschau

`render.worker` enthält ebenfalls beide vollständigen Kataloge, braucht aber nur `files.markdown`. Importiert `preview/markdown.ts` nur diese Texte, schrumpft er von 1.112.703 auf 383.894 Bytes (−66 %, gemessen). Er zählt nicht zum Budget. Die Änderung betrifft eine Datei.

## Das Budget anders festlegen

| Regel | Weniger Anhebungen | Weniger Konflikte | Nachteil |
| --- | --- | --- | --- |
| **Stufen von 25.000** (875.000, 900.000, 925.000) | 3 statt 13 | gleiche Werte vereint Git ohne Konflikt | bis zu 25.000 Bytes unbemerkt |
| **Liste erlaubter Textmodule im Einstieg** (nach A) | Texte der Bereiche fallen weg | nur bei neuen Texten der Startseite | setzt A voraus |
| **Getrennte Budgets für Code und Texte** | Code selten, Texte weiter oft | nur teilweise | ohne A bleibt die Textzahl ein Zähler |
| **Vergleich mit dem Zielbranch** (etwa höchstens +5.000 je PR) | keine Zahl im Repository | keine | CI muss den Zielbranch bauen oder seinen Wert speichern; schleichendes Wachstum bleibt erlaubt |

**Empfehlung:** jetzt Stufen, nach A die Liste erlaubter Textmodule plus eine niedrige feste Grenze. Den Vergleich mit dem Zielbranch erst erwägen, wenn das nicht reicht.

Der Stufenvergleich ist an den Werten der Historie nachgerechnet: 874.600 führt zu 875.000, 887.400 zu 900.000, 900.400 zu 925.000. Der Wert 910.000 von PR 333 läge in derselben Stufe.

## Startzeit

**Keine Variante startete messbar schneller.** Acht Runden im Wechsel, frisches Profil, Median [kleinster–größter Wert] in ms:

| Bau | erstes Bild ab Prozessstart | Fenster bis erstes Bild |
| --- | ---: | ---: |
| heute | 11.379 [10.073–12.788] | 6.205 [5.261–6.807] |
| A, Texte geteilt | 11.279 [10.955–28.834] | 6.500 [6.138–6.788] |
| B, eine Sprache | 11.538 [10.436–12.874] | 6.515 [5.730–7.294] |

- Der Rechner lief dabei nahe 100 % CPU. Die Werte sind deshalb weit höher als im Alltag, und Unterschiede unter etwa einer Sekunde sind nicht belastbar. Ob A oder B auf einem ruhigen Rechner etwas bringt oder kostet, ist offen.
- Paarweise verglichen (Fenster bis erstes Bild) lagen beide Varianten in 6 von 8 Runden hinter dem heutigen Bau, im Median A um 0,3 s und B um 0,6 s. Das liegt in der Streuung, spricht aber gegen einen Gewinn.
- Einen ganzen Katalog zu lesen, zu parsen und auszuführen dauerte in Node unter derselben Last im Median 38 ms (Deutsch) und 46 ms (Englisch). Mehr als diese Größenordnung ist je Sprache nicht zu holen.
- Das passt zu früheren Messungen: performance/04 fand beim Schritt von 1.886 auf 842 KB unter Linux keinen Gewinn. Nach performance/06 vergehen unter Windows rund 1,5 s, bevor das erste Skript der Seite läuft.
- Bei B zerfiel der Einstieg in rund 60 kleine Dateien. Das kann den Start bremsen und gehört bei einer Umsetzung geprüft. A blieb bei einer Datei.

Rohdaten: [startzeit.jsonl](startzeit.jsonl). Das vorhandene `scripts/measure/measure-start.mjs` brach hier ab, weil Windows das Profil nach dem Beenden noch sperrte (`EPERM`); ich habe mit einer angepassten Kopie gemessen.

## Was PR 333 noch vor dem Merge hilft

Gelesen auf `origin/feature/autopiloten` (`358209c6b`), dort nicht gebaut. Was im Einstieg liegt, habe ich dort über alle statischen Importe ab `main.ts` verfolgt.

1. **Texte des Workflow-Skills auslagern.** `workflows.skill` liest nur `src/shared/workflows/skill/index.ts`, auch auf PR 333. Das Modul lädt mit der Ansicht der Workflows. Nötig sind:
   - ein Modul `src/shared/i18n/workflow-skill.ts` nach dem Muster von `pull-request-claims.ts`,
   - `skill` aus `de/workflows.ts` und `en/workflows.ts` entfernen,
   - der Typ in `workflows/skill/types.ts`.

   Auf `main` spart das 11.600 Bytes. Für PR 333 gerechnet: 1.000.818 − 11.600 = 989.218, also 3.422 Bytes unter der Grenze von `main` (992.640). Weitere Texte im Einstieg können das aufbrauchen. Dann kann die Datei mit dem Budget auf dem Stand von `main` bleiben, und der Konflikt entfällt.
2. **`agentCli` ebenso.** Diese Texte liest nur der Hauptprozess (`minimap-cli.ts`). Das sind 1.834 Bytes auf `main`; PR 333 fügt dort weitere hinzu.
3. **`pull-request-claims`, `autopilots` und `event-names` sind schon richtig ausgelagert.** Kein statischer Weg führt von `main.ts` zu ihnen; sie laden erst mit nachgeladenen Ansichten wie Pull Requests und Workflows. Neue Texte von PR 333 gehören in solche Module statt in `mcp-server.ts` oder `workflow-monitor.ts`, die im Einstieg liegen.

Mit 910.000 liegt die Grenze dort bei 1.001.000. Beim letzten bekannten Messwert (1.000.818) sind nur 182 Bytes frei. Reicht das Auslagern nicht, gäbe die Stufe 925.000 (Grenze 1.017.500) rund 16.700 Bytes Luft. Beim Tempo der letzten Tage (29.488 Bytes seit dem 21. Dezember) hält das ohne Weg A nicht lange.

## Vorschlag für die Tickets

| Nr. | Ticket | Hängt ab von | Fertig, wenn |
| --- | --- | --- | --- |
| 1 | Budget in Stufen von 25.000 führen | – | Wert steht auf einer Stufe, die Meldung nennt die nächste, der Test deckt es ab |
| 2 | Texte mit nur einem Leser auslagern (`workflows.skill`, `agentCli`) | – | beide nicht mehr im Einstieg; entfällt, soweit PR 333 es mitnimmt |
| 3 | `render.worker` nur mit seinen Texten bauen | – | Worker unter 400 KB, Vorschau in beiden Sprachen geprüft |
| 4 | Bericht nennt Texte und Code getrennt | – | `entry-report-index.json` nennt Bytes je Gruppe und die Textmodule |
| 5 | Texte der Erweiterungen aus ihren Daten lösen | – | `plugins/index.ts` importiert keinen Katalog |
| 6 | Texte der Startseite vom Rest trennen und nachladen | 4, 5 | Einstieg unter 425.000 Bytes; Umgebung, Suche, Sprachwechsel in E2E geprüft; Startzeit auf ruhigem Rechner nicht schlechter |
| 7 | Liste erlaubter Textmodule, Budget senken | 6 | ein fremdes Textmodul im Einstieg lässt `npm run budget` scheitern |

Ticket 6 ändert den Zugang zu den Texten für die ganze Oberfläche. Davor sollte eine Entscheidung (ADR als Nachtrag zu 0005) stehen. Weg B lohnt danach nur, wenn die Startseite selbst zu groß wird.

# Clickdummy: Einstellungen › Workflow › Vorlagen › Variablen (cli-aufrufe/37)

Der Abschnitt **Workflow / Vorlagen** der Seite Einstellungen mit den drei Reitern aus Q13: **Vorlagen** (die echte `ConfigTemplatesTab.vue`), **Prompt-Texte** (Ticket 24/25, hier leer) und **Variablen**, dem lesenden Katalog aller Vorlagenvariablen. Je Variable: Namen (Sprache der App zuerst, dann die andere, Aliase), Beschreibung, wo verfügbar (mit „Pflicht“), Beispielwert aus der aktuellen Umgebung, „leer“, wo der Kontext fehlt. Im Entwurf einer Vorlage stehen unter dem Prompt die benutzten Variablen: bekannte verweisen auf ihren Eintrag, Bausteine tragen „Baustein“, Unbekanntes „unbekannt“. Spalte 860 px wie der Abschnitt heute. Grundlage: [Spec](../../spec.md) „Vorlagenvariablen (viertes Teil)“, Q12, Q13, Q17, Q23, Q26, Q27; [Ticket 37](../../issues/37-clickdummy-katalog-der-vorlagenvariablen.md).

Ort: `prototype/variablen/` (das Ticket nennt `prototype/vorlagenvariablen/`; der Auftrag dieser Runde legte `variablen` fest).

## Öffnen

- Mit Neuladen: `npm run clickdummy -- cli-aufrufe/variablen`, dann die Adresse aus der Ausgabe (Port 5175 oder der nächste freie).
- Ohne Server: `npm run clickdummy:build -- cli-aufrufe/variablen` schreibt `dist/clickdummy.html` (nicht im Repo, rund 0,9 MB). Öffnet über `file:///…/dist/clickdummy.html#katalog`.

## Was echt ist und was erfunden

- **Echt:** das Verzeichnis (`src/shared/template-variables/registry.ts`) mit Namen, Aliasen, Kontext, Orten und Pflicht; die Beispielwerte aus den echten Resolvern (`resolve`), samt ihrer Formatierung (Überschrift bei `referenzen`, Wort bei `beschreibung`, Spaltentitel bei `spalte`, Auftrag nach Phase bei `auftrag`); die Beschreibungen aus dem Katalog (`templateVariables`); die Namen der Einstiege (`workflow.templates.manage.entryNames`); die Bausteine (`BAUSTEINE`); die Grammatik der Namen (`placeholderPattern`); `ConfigTemplatesTab.vue` mit Liste, Einstiegen und Prompt; die Stile der Seite (`settings-page.css`, `.segmented`, `data-flash`).
- **Erfunden:** der Kontext der Beispielwerte (`daten.ts`; Nordlicht und Feature „Anmeldung“ wie in den Beispieldaten, Ticket „Passwort vergessen“, Epic „Konto und Zugang“, Branch, kein Modell gewählt); die Vorlage „Ticket mit Branch“ als Datei im Repository. Beim Bau (38) gibt den Kontext ein Vertrag aus der aktuellen Umgebung.
- **Neue Texte** stehen in `texte.ts` (de und en): Reiter, Gruppen je Kontext, die vier Orte ohne Einstieg (Start, Einrichtung, Agenten-Datei, Aufruf), Spalten, „Pflicht“, „leer“, „unbekannt“, „Baustein“, Filter und Zählung. Beim Bau nach `src/shared/i18n/*/workflow/settings.ts` unter `workflow.templates.variables`.

## Entwürfe

| Datei | Was |
|---|---|
| `SettingsTemplatesTabs.vue` | Reiter „Vorlagen“, „Prompt-Texte“, „Variablen“ (`role="tablist"`, `.segmented`, Pfeiltasten); `reveal(id)` wechselt auf „Variablen“ und markiert den Eintrag wie ein Treffer der Suche; ersetzt den Inhalt von `SettingsTemplates.vue` |
| `TemplateVariableCatalog.vue` | der Katalog: Filter nach Text und Ort, Zählung, Zeile mit dem Ticket der Beispielwerte, Gruppen je Kontext, je Variable eine Zeile mit Anker |
| `TemplatePromptVariables.vue` | die Variablen unter dem Prompt einer Vorlage: Verweis, „Baustein“, „unbekannt“ |
| `variable-view.ts` | reine Logik: Gruppen, Beispielwert (Zeilen, „+n Zeilen“), Orte im Verzeichnis, Einstieg → Ort, Variablen im Prompt |

`Variablen.vue`, `daten.ts`, `zustaende.ts` und `main.ts` gehören nur zum Clickdummy. `Variablen.vue` lädt Konfiguration und Vorlagen in die Stores (wie das Board beim Öffnen) und hängt `TemplatePromptVariables.vue` per Teleport unter das Feld „Prompt“ der echten `ConfigTemplatesTab.vue`, liest dafür Prompt und Haken der Einstiege aus dem DOM; beim Bau steht die Komponente in `ConfigTemplatesTab.vue` selbst. Im Clickdummy rollt das Dokument statt der Seite, damit Bilder der ganzen Seite alles zeigen.

## Anker (für „Aufruf“, Q23)

Jeder Eintrag trägt `id="variable-<id>"` und `data-setting="variable-<id>"`, mit der stabilen `id` aus dem Verzeichnis (nicht dem Namen: `datum`/`date` unterscheiden sich je Sprache), etwa `variable-branch`, `variable-date`, `variable-project`. Vorschlag für den Bau: der Verweis aus „Aufruf“ ruft `page.open('workflow-templates', 'variable-branch')`; der Abschnitt wechselt bei einem Ziel `variable-*` auf den Reiter „Variablen“, danach springt `SettingsPage.vue` wie heute zur Zeile (`data-setting`, `data-flash`, Mitte). Im Clickdummy gehört der Hash dem Kit, darum ist der Sprung der Zustand `#verweis` (die Markierung bleibt dort für das Bild stehen; in der App nach 1,6 s weg).

## Durchklicken

Gesehen in Bildern (Edge über `impeccable shot`, `file:///`) für alle Zustände, dazu `&last` und `&lang=en`. Durchgeklickt (Edge über Playwright, `file:///`): Liste unter dem Prompt, Tippen im Prompt (die Liste folgt), Klick auf einen Verweis (Reiter „Variablen“, Eintrag markiert), zurück auf „Vorlagen“, Filter „Aufruf“ (8 von 28), Suche `{{branch}}` (1 von 28). `impeccable detect` auf den drei Entwürfen: kein Befund.

1. `#katalog`: Ticket gewählt, Git-Repository. Gruppen Ticket, Feature, Epic, Worktree, Git, Umgebung, App, Anbieter in der Folge des Verzeichnisses. `worktree`, `section` und `modell` sind „leer“ (kein Worktree, keine Einrichtung, kein Modell gewählt).
2. `#ohne-ticket`: Ticket, Feature und Epic „leer“; `spezifikation` zeigt trotzdem „die Dokumentation zum Feature“ (so liefert es der Resolver, Frage 4).
3. `#kein-repository`: `branch` und `base` „leer“, oben „Kein Git-Repository“.
4. `#worktree`: `worktree`, `branch` und `base` aus dem Worktree, `umgebung` der Pfad des Worktrees.
5. `#verweis`: Sprung auf `{{branch}}`, wie aus „Aufruf“.
6. `#aufruf`: Filter „Verfügbar in: Aufruf“, die acht Variablen aus Q17.
7. `#keine-treffer`: Filter „tiket“, „Keine Treffer“, „0 von 28“.
8. `#entwurf`: Reiter „Vorlagen“, Vorlage „Ticket mit Branch“ (Einstiege Ticket, Bug-Ticket). Unter dem Prompt: `{{datei}}`, `{{branch}}`, `{{base}}`, `{{auftrag}}`, `{{referenzen}}`, `{{spalte}}` als Verweise, `{{tiket-titel}}` „unbekannt“, `{{tickets}}` „unbekannt“ (gibt es, gilt aber nur in der Einrichtung, Frage 2), `{{baustein:warten}}` „Baustein“. Ein Klick auf einen Verweis springt in den Katalog; Tippen im Prompt oder ein Haken an den Einstiegen ändert die Liste (der Rahmen liest alle 200 ms nach).

## Hash-Links

| Hash | Was |
|---|---|
| `#katalog` | Katalog, Ticket gewählt, Git-Repository |
| `#ohne-ticket` | kein Ticket gewählt |
| `#kein-repository` | kein Git-Repository |
| `#worktree` | im Worktree |
| `#verweis` | Sprung auf `{{branch}}` wie aus „Aufruf“ |
| `#aufruf` | Filter „Verfügbar in: Aufruf“ |
| `#keine-treffer` | Filter ohne Treffer |
| `#entwurf` | Entwurf einer Vorlage mit bekannten, Baustein und unbekannten Variablen |
| `&last` | Lastdaten: langer Pfad, Branch und Ticket-Titel, zwölf Referenzen, Epic mit zwölf Features |
| `&host=win32`, `&lang=en` | System, englische Texte (Namen dann en zuerst) |

## Bilder

Unter `bilder/<zustand>/` je Zustand bei 1280 und 1030 px, ganze Seite (`1280x900-full.png`, `1030x900-full.png`): alle acht Zustände und `katalog-last` (`#katalog&last`).

## Offen für die Abnahme

1. **Form des Katalogs:** Gruppen je Kontext mit drei Spalten (Variable mit Beschreibung · Verfügbar in · Beispiel), so gebaut; oder eine flache Liste nach Namen? **Empfehlung:** Gruppen je Kontext lassen; sie folgen dem Verzeichnis (je Kontext eine Datei), und eine neue Variable landet ohne Änderung in ihrer Gruppe.
2. **Bekannt, aber hier nicht gültig:** `{{tickets}}` in einer Sitzungsvorlage bleibt nach `substitute` stehen und heißt darum „unbekannt“, obwohl der Katalog sie führt. Ein eigenes Wort („gilt hier nicht“) mit Verweis auf den Eintrag? **Empfehlung:** ja, „gilt hier nicht“ mit Verweis; „unbekannt“ nur für Namen, die das Verzeichnis nicht kennt. Das wäre eine neue Entscheidung zur Spec (Q12 sagt nur „unbekannt“).
3. **Hervorheben im Prompt:** die Spec sagt „hebt bekannte Variablen hervor“. Gebaut ist eine Liste unter dem Feld (ein `textarea` kann nicht färben). Farbe im Text selbst bräuchte einen Editor statt des Felds. **Empfehlung:** die Liste unter dem Feld lassen und das Hervorheben in der Spec so verstehen.
4. **`spezifikation` ohne Feature:** der Resolver gibt ohne Feature das Wort „die Dokumentation zum Feature“, kein „leer“. So zeigen oder im Katalog als „leer“? **Empfehlung:** so zeigen; der Katalog zeigt, was die Vorlage bekäme.
5. **Quelle der Beispielwerte:** das gewählte Ticket (das offene im Board), sonst „Kein Ticket gewählt“, so gebaut; oder eine Auswahl des Tickets im Reiter? **Empfehlung:** das gewählte Ticket, keine Auswahl; der Reiter bleibt lesend.
6. **Einrichtung und Agenten-Datei:** `tickets` hat in jeder Umgebung einen Wert (der Ordner der Tickets), `section` nur während der Einrichtung, darum „leer“. So lassen? **Empfehlung:** ja.
7. **Bausteine im Katalog:** `{{baustein:…}}` gilt in jeder Vorlage, steht aber nicht im Katalog. Eine Gruppe „Bausteine“ mit den acht Namen und Verweis auf ihren Prompttext im Reiter „Prompt-Texte“? **Empfehlung:** ja, als letzte Gruppe, sobald Ticket 25 den Reiter baut; nicht in 38.
8. **Einstieg → Ort:** für „bekannt“ im Entwurf gilt die Vorlage an ihren Einstiegen (Ticket, Bug-Ticket, Neues Ticket, Neuer Bug, Autopilot → Sitzung im Ticket; Neues Feature; Session im Feature → Board; Session im Epic; Session ohne Feature → freie Session; Worktree zusammenführen) und immer beim Start; „Prototyp erstellen“ nur mit Bausteinen. Diese Tafel gibt es im Code noch nicht (`variable-view.ts`, `USE_OF_ENTRY`). **Empfehlung:** sie beim Bau neben `templateEntries` in `src/shared/workflow/templates.ts` anlegen, mit Test.
9. **Filter:** Text und „Verfügbar in“, so gebaut. Bei 28 Variablen nötig? **Empfehlung:** lassen; „Verfügbar in: Aufruf“ ist das Ziel, das „Aufruf“ für die volle Liste braucht (Q23).
10. **Reiterleiste mit 24/25:** die Reiter baut dieser Entwurf (`SettingsTemplatesTabs.vue`); „Prompt-Texte“ füllt Ticket 25. **Empfehlung:** die Leiste mit 38 bauen, „Prompt-Texte“ bis 25 ausblenden statt leer zeigen.
11. **„unbekannt“ in Rot:** wie „Flag unbekannt“ im Aufruf (`.state.error`). Oder ruhig grau, weil eine unbekannte Variable nur stehen bleibt? **Empfehlung:** Rot wie im Aufruf; meist ist es ein Tippfehler.
12. **Ein Kontext für alle Gruppen:** mit gewähltem Ticket trägt der Kontext Ticket, Feature und Epic zugleich; darum zeigen `{{name}}` und `{{beschreibung}}` die Werte des Epics („Konto und Zugang“), obwohl sie in einer Session im Feature dessen Titel wären. Für den Vertrag von 38: ein Kontext für alle, oder je Ort ein eigener (Beispiel je Spalte „Verfügbar in“)? **Empfehlung:** ein Kontext, aber je Variable mit dem ersten Ort ihrer `uses` aufgelöst (Ticket vor Feature vor Epic), damit `name` im Ticket den Titel des Features zeigt.
13. **Entwurf beim Wechsel des Reiters:** der Reiter „Vorlagen“ hängt beim Wechsel aus; ein Klick auf einen Verweis im Entwurf verlässt den Entwurf (er speichert wie beim Verlassen der Seite), und zurück auf „Vorlagen“ steht die erste Vorlage offen statt der bearbeiteten. **Empfehlung:** die Reiter mit `KeepAlive` (oder `v-show`) halten, damit Auswahl und Entwurf bleiben.

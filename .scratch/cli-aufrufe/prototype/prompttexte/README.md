# Clickdummy: Einstellungen › Workflow › Vorlagen › Prompt-Texte (cli-aufrufe/24)

Der neue Reiter **Prompt-Texte** in Einstellungen › Workflow › Vorlagen, neben „Vorlagen“ und „Variablen“ (Q13), in der Spalte von 860 px und mit den Stilen der echten Seite (`settings-page.css`, `data-section="workflow-templates"`). Links die Liste aller Texte des Katalogs nach Gruppen mit Filter, rechts der gewählte Text je Sprache: Feld, Zustand oder Grund als Wort, Zeichen und Grenze, „Speichern“, „Verwerfen“, „Zurücksetzen“, darunter die Sperren und bei einer Abweichung die Vorgabe. Grundlage: [Spec](../../spec.md) „Prompts (zweites Modul)“, P1, P2, Q13, Q14 (`block.untrusted` gesperrt, Abweichungen je Sprache), Q20–Q21; [Ticket 24](../../issues/24-clickdummy-prompttexte.md).

## Öffnen

- Mit Neuladen: `npm run clickdummy -- cli-aufrufe/prompttexte`, dann die Adresse aus der Ausgabe (Port 5175 oder der nächste freie).
- Ohne Server: `npm run clickdummy:build -- cli-aufrufe/prompttexte` schreibt `dist/clickdummy.html` (nicht im Repo, rund 0,9 MB). Öffnet über `file:///…/dist/clickdummy.html#vorgabe`.

## Was echt ist und was erfunden

- **Echt:** der Katalog der Prompttexte (`src/shared/prompts/texts/{de,en}`, `ids.ts`) als Daten, 107 Texte; der Vertrag `prompts` (`texts`, `override.set`, `override.reset`, `changed`); die Prüfung beim Speichern (`checkOverride`: `empty`, `too-large`, `control-character`, `placeholder-unknown`, `placeholder-missing`, `locked-part`, in dieser Folge) und die Zustände `default`, `overridden`, `default-changed` (`promptTextViews`, `readPromptFile`, `setOverride`, `resetOverride` aus `prompt-file.ts`). Der falsche Hauptprozess (`daten.ts`) ist `main/prompts/` ohne Datei: Gründe entstehen in echtem Code, Schreibzugriffe stehen im Protokoll des Panels. Der Reiter „Vorlagen“ ist die echte `ConfigTemplatesTab.vue` mit den Beispieldaten.
- **Erfunden bzw. neu:** die Wörter in `texte.ts` (de und en: Reiter, Gruppen, Zustände, Gründe, „Dieser Rechner“); beim Bau (25) in den Katalog `src/shared/i18n/*/` (Vorschlag `workflow.promptTexts`). Die Gruppen der Liste kommen aus dem ersten Glied der Kennung (seit 25 `src/renderer/src/workflow/prompt-texts.ts`). Der Reiter „Variablen“ ist leer (Ticket 37).
- **Abweichung zur App:** der Kopf zeigt im Reiter „Vorlagen“ nur „Dieser Ordner“ ohne Namen der Umgebung, weil der Clickdummy keine Umgebung öffnet.

## Entwürfe

Seit Ticket 25 gebaut: Die Entwürfe sind nach `src/` umgezogen, der Clickdummy importiert sie von dort.

| Datei | Was |
|---|---|
| `src/renderer/src/components/workflow/PromptTextsTab.vue` | Reiter: liest die Texte aus dem Store `prompt-texts` (`prompts.texts`, folgt `prompts.changed`); Entwürfe und Gründe je Text und Sprache; Speichern, Verwerfen, Zurücksetzen |
| `src/renderer/src/components/workflow/PromptTextList.vue` | Filter, Liste nach Gruppen mit Zahl, je Text Kennung, erste Zeile, Zustand je Sprache als Marke (`DE · geändert`, `gesperrt`, `Entwurf`); feste Höhe, rollt |
| `src/renderer/src/components/workflow/PromptTextEditor.vue` | Kennung, Gruppe, Umschalter Deutsch · English mit Zustand je Sprache, Feld, Zustand/Grund als Wort, Zeichen/Grenze, Knöpfe, „Gesperrt“ (Platzhalter und gesperrte Teile, „fehlt“ und „unbekannt“ beim Tippen), Vorgabe zugeklappt |
| `src/renderer/src/workflow/prompt-texts.ts` | reine Logik (Gruppen mit `ollama.result.*` für sich, Filter, Zustand, Sperren des Entwurfs) |
| `src/shared/i18n/*/workflow/prompt-texts.ts` | Wörter des Reiters, de und en; „Dieser Rechner“ in `settingsPage.machineScope` |
| `texte.ts` | nur noch die Wörter der Reiterleiste im Rahmen (die Leiste baut 38) |

`Vorlagen.vue` (Rahmen mit den drei Reitern), `daten.ts`, `zustaende.ts` und `main.ts` gehören nur zum Clickdummy; die Reiterleiste (`.segmented` mit `role="tablist"`) zieht beim Bau in `SettingsTemplates.vue`.

## Durchklicken

Durchgeklickt (Edge über Playwright, `file:///`, ohne Fehler in der Konsole): Text wählen, tippen („Entwurf“), „Speichern“ (Liste zeigt `DE · geändert`, Umschalter `Deutsch · geändert`), Sprache wechseln (Englisch bleibt „Vorgabe“), „Zurücksetzen“, Entwurf bleibt beim Wechsel des Texts, unbekannter Platzhalter als „unbekannt“ beim Tippen, „Verwerfen“, Filter mit und ohne Treffer, Wechsel der Reiter per Klick und Pfeiltaste, alle Zustände, Randfall „nicht gespeichert“, Lastdaten, `lang=en`.

1. `#vorgabe`: `turn.decision`, Deutsch, „Vorgabe“. Tippen macht einen Entwurf; „Speichern“ prüft im echten Katalog.
2. Gründe stehen als Wort neben dem Zähler (rot), das Feld bekommt einen roten Rahmen; gespeichert wird nichts. Die Marken unter „Gesperrt“ zeigen schon beim Tippen „fehlt“ oder „unbekannt“.
3. Je Sprache eine eigene Abweichung: Der Umschalter Deutsch · English trägt den Zustand je Sprache, die Liste je Sprache eine Marke.
4. „Vorgabe geändert“: Die Abweichung bleibt; „Neue Vorgabe“ klappt die heutige Vorgabe auf, „Zurücksetzen“ übernimmt sie.
5. `block.untrusted` ist ganz gesperrt: Feld nur lesend, „gesperrt“, keine Knöpfe (Q14).

## Hash-Links

| Hash | Was |
|---|---|
| `#vorgabe` | Vorgabe (`turn.decision`, Deutsch) |
| `#geaendert` | `inbox.section.assignment` deutsch geändert, Vorgabe aufgeklappt |
| `#vorgabe-geaendert` | `review.independent`: Abweichung zu einer älteren Vorgabe, „Neue Vorgabe“ aufgeklappt |
| `#englisch` | `turn.decision` englisch geändert, deutsch Vorgabe |
| `#placeholder-missing` | `Auftrag:` ohne `{{from}}` gespeichert |
| `#placeholder-unknown` | `{{ticket}}` gespeichert |
| `#locked-part` | `turn.decision` ohne `no_reply` gespeichert |
| `#too-large` | `review.independent` über 4000 Zeichen gespeichert |
| `#gesperrt` | `block.untrusted` |
| `#filter` | Filter „inbox“ |
| `#vorlagen` | Reiter „Vorlagen“ (echte Komponente) |
| `&last` | Lastdaten: jeder dritte Text deutsch geändert, jeder fünfte englisch, jeder einundzwanzigste deutsch mit „Vorgabe geändert“ |
| `&nicht-gespeichert` | Randfall: `prompts.json` von neuerer Fassung, Speichern und Zurücksetzen ergeben `unsaved` |
| `&lang=en` | englische Oberfläche (die Sprache des Texts folgt ihr zu Beginn) |

## Bilder

Unter `bilder/` je Zustand bei 1280 und 1030 px (ganze Seite, PNG): `vorgabe`, `geaendert`, `vorgabe-geaendert`, `englisch`, `placeholder-missing`, `placeholder-unknown`, `locked-part`, `too-large`, `gesperrt`, `filter`.

## Offen für die Abnahme

1. **Speichern:** ausdrücklich mit „Speichern“ je Text und Sprache (so gebaut), oder still wie im Reiter „Vorlagen“ (Autosave)? Empfehlung: ausdrücklich, weil ein Text beim Speichern mit einem Grund abgewiesen werden kann und eine halbe Änderung an einer Anweisung an Agenten nicht still wirken soll; passt zu Q21 (freie Texte erst mit „Übernehmen“).
2. **Namen der Texte:** die Liste zeigt die Kennung (`inbox.section.assignment`) und die erste Zeile. Eigene Namen je Text (de, en; rund 110 Einträge im UI-Katalog) oder Kennungen lassen? Empfehlung: Kennungen lassen; sie sind eindeutig, stehen so in Doku und Protokoll (`prompts.invalid`), und die erste Zeile sagt, worum es geht.
3. **Gesperrte Teile im Feld:** ein Textfeld kann Teile nicht sperren; gebaut sind Marken unter dem Feld, die beim Tippen „fehlt“ oder „unbekannt“ zeigen, gesperrt wird erst beim Speichern. Alternative: Editor mit nicht löschbaren Platzhaltern (CodeMirror-Dekorationen). Empfehlung: Marken lassen; der Editor wäre viel Code für eine seltene Änderung.
4. **Zu lang:** das Feld hat keine `maxlength`, damit Einfügen nicht still kürzt; der Zähler wird rot, „Speichern“ gibt `too-large`. Oder `maxlength` = Grenze? Empfehlung: so lassen.
5. **Vorgabe zum Vergleich:** bei „geändert“ zugeklappt „Vorgabe“, bei „Vorgabe geändert“ „Neue Vorgabe“, ohne Unterschiede hervorzuheben. Reicht das, oder ein Vergleich (Diff) alt/neu? Empfehlung: reicht für die erste Fassung; ein Diff braucht auch die alte Vorgabe (`base`), die der Vertrag heute nicht schickt.
6. **Geltung im Kopf:** „Dieser Rechner“ im Reiter „Prompt-Texte“, „Dieser Ordner · <Umgebung>“ in „Vorlagen“ (der Abschnitt gilt heute als Ordnerabschnitt). Je Reiter wechseln (so gebaut)? Empfehlung: ja; Prompttexte gelten app-weit (Spec „Nicht-Ziele“), ein fester „Dieser Ordner“ wäre falsch.
7. **Form der Reiter:** `.segmented` mit `role="tablist"` wie die Umschalter der Seite (Board | Liste, Anbieter im „Aufruf“). Dieselbe Leiste braucht Ticket 37 („Variablen“). Empfehlung: so, einmal in `SettingsTemplates.vue` für beide.
8. **`unsaved`:** der Grund des Vertrags, wenn `prompts.json` von einer neueren Fassung ist, steht als „nicht gespeichert“ am Text wie die übrigen Gründe; ein eigener Hinweis über der Liste fehlt. Empfehlung: so lassen; die Datei betrifft jeden Text, aber der Grund erscheint erst beim Speichern, wo er hingehört.
9. **Gruppen:** zwölf Gruppen nach dem Präfix der Kennung, alle offen, Ollama allein mit 50 Texten (Werkzeugergebnisse). Gruppen zuklappbar machen oder `ollama.result.*` als eigene Gruppe? Empfehlung: `ollama.result.*` als eigene Gruppe „Ollama: Werkzeugergebnisse“, sonst so.
10. **Sprache des Texts:** beginnt mit der Sprache der App und ist im Entwurf umschaltbar, unabhängig von ihr. Merken je Sitzung? Empfehlung: nicht merken; die Sprache der App ist die, die wirkt (P2).

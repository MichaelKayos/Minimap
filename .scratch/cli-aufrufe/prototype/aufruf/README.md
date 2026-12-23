# Clickdummy: Einstellungen › Anbieter › Aufruf (cli-aufrufe/09)

Der neue Abschnitt **Anbieter / Aufruf** der Seite Einstellungen, in der Spalte und mit den Stilen der echten Seite (`settings-page.css`). Je Anbieter (Claude Code, Codex, Antigravity; Ollama und Minimaps eigene Prozesse ohne Teil): **Programm**, **Weg**, **Aufruf** (Vorschau), **Werte**, **Zusatzargumente**, **Zusatzvariablen** und **Alle zurücksetzen**. Grundlage: [Spec](../../spec.md) Q1–Q9, Q14, Q17, Abschnitte „Oberfläche“, „Sicherheit“, „Gründe“; [Ticket 09](../../issues/09-clickdummy-aufruf.md).

## Öffnen

- Mit Neuladen: `npm run clickdummy -- cli-aufrufe/aufruf`, dann die Adresse aus der Ausgabe (Port 5175 oder der nächste freie).
- Ohne Server: `npm run clickdummy:build -- cli-aufrufe/aufruf` schreibt `dist/clickdummy.html` (nicht im Repo, rund 0,9 MB). Öffnet über `file:///…/dist/clickdummy.html#vorgabe`.

## Was echt ist und was erfunden

- **Echt:** der Aufrufkatalog, die Zusammensetzung und die Vorschau (`src/shared/cli-calls/`: `previewCall`, `previewProfiles`, `entryProblem`, `extraProblems`, `variableProblem`, `withEntry` …), der Vertrag `cliCalls` (Vorschau, Ändern, Zurücksetzen, `changed`), die Namen der Einträge (`cliCalls.entries`), die Knöpfe und Wörter aus `providerSettings`, die Profilnamen aus `nativeOptions`, `SettingsRow`-Zeilen und die Stile der Seite. Der falsche Hauptprozess (`daten.ts`) ist `main/cli-calls/overrides.ts` ohne Datei: Gründe beim Speichern entstehen in echtem Code, Schreibzugriffe stehen im Protokoll des Panels.
- **Erfunden, weil der Vertrag es noch nicht hat** (`programm.ts`): das Programm je Anbieter mit Wählen und Zurücksetzen (heute nur `providers.executable` für Codex), `program-missing` und `program-incompatible`, und die Hilfe der CLI, aus der „unbekannt“ (`flag-unknown`) und „nicht prüfbar“ entstehen. Wählen und Zurücksetzen stehen im Protokoll als `cli-calls.program.* (Vorschlag)`.
- **Neue Texte** stehen in `texte.ts` (de und en): Namen der Wege, Zustandswörter, Gründe (wie im Autopiloten), die Zeilen mit der Folge. Beim Bau nach `src/shared/i18n/*/cli-calls.ts` unter `cliCalls.view`.

## Entwürfe

| Datei | Was |
|---|---|
| `ProviderCallSection.vue` | Abschnitt: Anbieter, Programm, Weg, Teile; Platz `profiles` für den Block „Profile“ (Ticket 30) |
| `ProviderCallProgram.vue` | Programm mit Pfad, Version, Zustand als Wort, „Datei wählen“, „Zurücksetzen“ |
| `ProviderCallPreview.vue` | Aufruf zum Kopieren; Variablen vorn wie in der Shell, Platzhalter und Gekürztes leiser; bei Codex Profil und RPC-Werte „fest“ |
| `ProviderCallEntries.vue` | Richtlinienwerte mit Zustand als Wort, Ändern, Entfernen, Zurücksetzen, Zeile mit der Folge; feste Werte zugeklappt |
| `ProviderCallExtras.vue` | Zusatzargumente als Wörter, Grund je Wort, „unbekannt“ und „nicht prüfbar“ |
| `ProviderCallVariables.vue` | Zusatzvariablen mit „geheim“, Minimaps Variablen gekürzt und „fest“, geerbte Variablen |
| `call-view.ts` | reine Logik (Namen, Zustand, Bedienelement, Lockerung, Wörter) |

`Aufruf.vue`, `daten.ts`, `fake.ts`, `zustaende.ts` und `main.ts` gehören nur zum Clickdummy.

**Echte Komponenten:** „Weg“ und „Profil“ sind `SettingsRow.vue`. Die Zeilen der Werte und des Programms nehmen ihre Klassen (`settings-row`, `settings-row-label`, `settings-row-note`) statt der Komponente, weil sie unter dem Namen noch das Flag und die Zeile mit der Folge tragen und mehrere Bedienelemente haben; `SettingsRow` hat dafür keinen Platz. `ProviderExecutable.vue`, `ProviderCliStatus.vue` und `ProviderPolicyRows.vue` (Ticket 09) sind Vorbild, nicht eingebunden: Die ersten beiden gelten nur für Codex bzw. Claude und Gemini und lesen ihre eigenen Stores, die dritte bedient die Regeln eines Ordners. Beim Bau (10) ersetzt `ProviderCallProgram.vue` den Teil „Programm“ von `ProviderExecutable.vue`.

## Durchklicken

Durchgeklickt (Edge über Playwright, `file:///`): Haken und „Zurücksetzen“ je Wert, Entwurf der Zusatzargumente und einer neuen Variable bleibt beim Ändern eines Werts, „Übernehmen“, „geheim“ (gekürzt in der Zeile), „Alle zurücksetzen“, „Datei wählen“ und „Zurücksetzen“ des Programms, „Kopieren“, Wechsel der Zustände ohne Reste, Profil im Codex-Chat; dazu `host=win32` und `lang=en` angesehen.


1. `#vorgabe`: Claude Code, Weg Chat, alle Werte „Vorgabe“. Haken, Text oder „Entfernen“ ändern den Wert; der Zustand wird „geändert“ oder „entfernt“, die Vorschau folgt sofort; „Zurücksetzen“ je Wert, „Alle zurücksetzen“ je Anbieter.
2. Wo ein Wert die Isolation lockert (`--setting-sources`, `--strict-mcp-config`, `disableAllHooks`, Codex `windows.sandbox`), steht genau eine Zeile mit der Folge unter dem Namen. Beim abgesicherten Modus steht der Satz, den die App heute schon hat.
3. Weg wechseln: „Agenten-Turn“ ist `claude.turn` (Q6). Codex: Chat zeigt unter dem Aufruf „Profil“ und die RPC-Werte, nur lesend.
4. Zusatzargumente: eintippen, „Übernehmen“. `--permission-prompt-tool none` wird abgewiesen („Flag gesperrt“ am Wort), nichts gespeichert. Ein Flag, das die Hilfe nicht nennt, trägt „unbekannt“; ohne lesbare Hilfe „nicht prüfbar“.
5. Zusatzvariablen: „Hinzufügen“, Name, Wert, „geheim“ (der Wert steht dann nur als Punkte, in der Vorschau gekürzt). `HTTPS-PROXY` ergibt „Wert ungültig“, `MINIMAP_AGENT_TOKEN` „Flag gesperrt“, an der Zeile.
6. Programm: „Datei wählen“ nimmt einen erfundenen Pfad, „Zurücksetzen“ geht zurück auf automatisch.

## Hash-Links

| Hash | Was |
|---|---|
| `#vorgabe` | Vorgabe (Claude Code, Chat) |
| `#geaendert` | abgesicherter Modus an, Hooks an (geändert, mit Folge) |
| `#entfernt` | `--setting-sources` und `--strict-mcp-config` entfernt (mit Folge) |
| `#fest` | feste Werte aufgeklappt |
| `#agenten-turn` | Weg „Agenten-Turn“ |
| `#programm-gewaehlt` | Programm gewählt |
| `#programm-fehlt` | Codex: Programm fehlt |
| `#programm-unpassend` | Antigravity: gewählter Pfad unpassend |
| `#flag-locked` | Zusatzargument trifft festes Flag |
| `#flag-unknown` | Zusatzargument fehlt in `--help` |
| `#nicht-pruefbar` | Antigravity ohne lesbare Hilfe |
| `#value-invalid` | Zusatzvariable mit ungültigem Namen |
| `#variable-gesperrt` | Zusatzvariable trifft Minimaps Variable |
| `#variable` | Zusatzvariable normal |
| `#variable-geheim` | Zusatzvariable geheim, feste Variablen gekürzt |
| `#codex-rpc` | Codex-Chat mit Profil „Arbeitsordner freigeben“, `windows.sandbox` entfernt |
| `&last` | Lastdaten: langer Aufruf, zwölf Zusatzvariablen im Chat von Claude Code |
| `&host=win32`, `&lang=en` | Windows-Pfade, englische Texte |

## Bilder

Unter `bilder/` je Zustand bei 1280 und 1030 px (ganze Seite, verlustfrei, damit Rot nicht wie Amber aussieht): `vorgabe`, `geaendert`, `flag-locked`, `variable-geheim`, `programm-fehlt`. Die übrigen Zustände über die Hash-Links.

## Offen für die Abnahme

1. **Ort:** ein eigener Abschnitt „Anbieter / Aufruf“ mit Umschalter Claude Code · Codex · Antigravity (so gebaut), oder je Anbieter ein Teil in „Verbindungen und Diagnose“?
2. **Welche Wege:** alle Wege des Katalogs je Anbieter (so gebaut, auch Proben, Befehle der Sessions, Kontingent), oder nur die mit einstellbaren Werten? `minimap.*` hat keinen Teil.
3. **Programm je Anbieter im Vertrag:** `providers.executable` kennt nur Codex; Vorschlag `cliCalls.program` (Wählen, Zurücksetzen, Zustand, Version) für cli-aufrufe/10.
4. **`flag-unknown` und „nicht prüfbar“ vor dem Start:** die Vorschau bekommt keine Hilfe der CLI; Vorschlag: je Zusatzargument ein Zustand in `cliCalls.preview`.
5. **Zeile mit der Folge:** `CallEntry` hat kein Feld `consequence`; hier eine Liste im Entwurf für vier Einträge (`call-view.ts`). Ins Katalogfeld übernehmen? Und der Satz beim abgesicherten Modus (heute `claudeSafeModeNote`) bleiben?
6. **Geheime Werte:** `cliCalls.preview` gibt `overrides.env` ungekürzt ans Fenster; das Feld zeigt nur Punkte. Soll der Vertrag geheime Werte gar nicht erst schicken (dann „Ändern“ statt Anzeigen)?
7. **Variablen doppelt:** die Vorschau zeigt alle Variablen vorn (`NAME=wert`), „Zusatzvariablen“ zeigt Minimaps Variablen noch einmal „fest“ (beides steht in der Spec). Eines davon streichen?
8. **Spalte:** 640 px wie die übrigen Abschnitte; lange `-c`-Schlüssel brechen im Namen um, JSON-Werte (`--settings env`) stehen in einem Feld von 180 px. Breiter wie „Vorlagen“ (860 px), oder JSON in einem eigenen Feld darunter?
9. **Form der Zeile zum Kopieren:** immer wie eine POSIX-Shell (`NAME=wert` vorn, einfache Anführungszeichen, `< <prompt>`), auch mit `host=win32`. Der Codex-Chat nimmt den Prompt über RPC und gibt es nur auf Windows x64; die Vorschau zeigt ihn trotzdem auf jedem System (die Vorschau nimmt das erste System des Wegs). Je System eine eigene Form, oder bei „nur Windows“ ein Wort am Weg?
10. **Proben und Befehle der Sessions:** ihre Vorschau ist die Vereinigung aller Wörter je Aufruf (`--version <version> --help <help> …`), kein Aufruf, der so läuft. Diese Wege ausblenden oder je Probe zeigen?
11. **Speichern:** Werte speichern sofort (Haken, Text beim Verlassen des Felds); Zusatzargumente und Zusatzvariablen erst mit „Übernehmen“. So lassen oder einheitlich?

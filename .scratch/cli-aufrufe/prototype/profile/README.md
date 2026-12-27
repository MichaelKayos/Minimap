# Clickdummy: Profile im Teil „Aufruf“ (cli-aufrufe/30)

Der Block **Profile** im Abschnitt **Anbieter / Aufruf**, auf dem angenommenen Clickdummy 09 (`../aufruf/`, unverändert eingebunden; Q18). Je Weg mit Abbildung steht unter den Werten je Profil (`read-only`, `approval`, `workspace`, `full`, die Teilmenge des Wegs nach Q10) seine Abbildung: Name, Flag, Zustand als Wort, ändern, entfernen, „Zurücksetzen“ je Wert, je Profil und „Profile zurücksetzen“ für alle Profile des Wegs. Grundlage: [Spec](../../spec.md) „Berechtigungsprofile“, Q10, Q11, Q16, Q18–Q24, Q28, Q31; [Ticket 30](../../issues/30-clickdummy-profile-im-aufruf.md).

## Öffnen

- Mit Neuladen: `npm run clickdummy -- cli-aufrufe/profile`.
- Ohne Server: `npm run clickdummy:build -- cli-aufrufe/profile` schreibt `dist/clickdummy.html` (nicht im Repo, rund 0,9 MB), öffnet über `file:///…/dist/clickdummy.html#vorgabe`.

## Was echt ist und was erfunden

- **Echt:** die Abbildung (`src/shared/cli-calls/profiles.ts`), Zustand, Folge und Warnung je Zeile aus `previewProfiles` (`profile-preview.ts`), die Prüfung beim Speichern (`profileEntryProblem`, `flag-locked` und `value-invalid`), die Folge einer Lockerung (`profile-loosening.ts`, Texte `cliCalls.loosens`), der Vertrag `cliCalls` mit `part: 'profile'` und den Zurücksetzen `profile-entry`, `profile`, `profiles`. Der falsche Hauptprozess ist der aus 09 (`../aufruf/daten.ts`). Namen der Profile aus `nativeOptions.profiles`, der Modi aus `sessionDialogs.newSession.permissionModes` und `geminiModes`, die Warnung aus `bypassWarning`, die Rückfrage aus `nativeOptions.fullConfirmation`.
- **Neu:** `texte.ts` (Überschrift „Profile“, „Profile zurücksetzen“, „mit Shell“, „Nutzerregeln“), `profile-view.ts` (Zeilen mit dem Zwilling der Unterwahl `shell`, Bedienelement, Modi je Weg, Wort je Profil), der Entwurf `ProviderCallProfiles.vue`.
- **Nur Clickdummy:** `Profile.vue` (Rahmen, Spalte 860 px nach Q20), `zustaende.ts`, `main.ts`. Ollama hat keinen Weg im Vertrag; der Teil von Ollama liest `previewProfiles('ollama', {})` direkt (Frage 4).

## Form

- Je Profil eine zuklappbare Gruppe; die Kopfzeile trägt Name, Kennung, die Warnung „ohne jede Rückfrage“ (rot, nur bei `full`, auch mit Abweichung) und ein Wort: „Vorgabe“, „geändert · n“ oder „fest“, dazu „Zurücksetzen“ des Profils. Einstellbare Profile beginnen offen, feste zu.
- Zeilen wie die Werte: Name, Flag, darunter der Wert mit Shell („mit Shell: …“) und die eine Zeile mit der Folge („Lockert: weniger Rückfragen“). Der Modus ist eine Wahl mit den Modi des Wegs (`claude --bg` mit `manual`, `agy` mit eigenen Namen), Listen und JSON ein Textfeld, Schalter ein Haken, die Nutzerregeln von Turn-`full` ein leeres Feld mit dem Wort.
- In einem festen Profil steht „fest“ nur einmal, am Profil; lange feste Werte (Sandbox von Codex) unter dem Namen.

## Hash-Links

| Hash | Begriff im Ticket |
|---|---|
| `#vorgabe` | Vorgabe (Claude Code, Chat) |
| `#geaendert` | geändert ohne Lockerung (`workspace`: Werkzeuge ohne `Write`) |
| `#lockert` | Folge bei Lockerung: Modus, Werkzeuge, Rückfragen, ein Wert entfernt |
| `#full-geaendert` | Warnung bei `full` bleibt mit Abweichung |
| `#nur-lesen` | `read-only` lesend, aufgeklappt |
| `#rueckfrage` | Rückfrage vor einer Lockerung (Randfall, Frage 1) |
| `#agenten-turn` | Agenten-Turn ohne `approval`, Nutzerregeln |
| `#hintergrund` | `claude.background` (Dialog „Neue Session“): Modus fest (Q28) |
| `#flag-locked` | `--permission-mode auto` als Zusatzargument auf `claude.background`: „Flag gesperrt“ |
| `#terminal` | `claude.terminal`: dieselbe Abbildung, einstellbar |
| `#agy-terminal` | `antigravity.terminal` (`agy -i`): Modi je Profil |
| `#codex-rpc` | Codex-RPC fest, Vorschau mit `full` (Q31) |
| `#ollama` | Teil von Ollama: Werkzeugangebot nur lesend |
| `&last` | Lastdaten: Abweichungen mit langen Listen und JSON in drei Profilen, dazu die Lastdaten aus 09 (mit `#vorgabe`) |
| `&rueckfrage` | Randfall: jede Lockerung fragt nach |
| `&lang=en`, `&host=win32` | englische Texte, Windows |

## Durchgeklickt

Mit Playwright (Edge, `file:///`): Modus ändern (Folge erscheint, Profil „geändert · 1“), Wert entfernen, ungültiges JSON („Wert ungültig“, nichts gespeichert), Zurücksetzen je Wert, je Profil, „Profile zurücksetzen“, `full` ändern (Warnung bleibt), Rückfrage abbrechen (gespeicherter Wert bleibt) und bestätigen, `flag-locked` im Zusatzargument, `lang=en`. Keine Fehler in der Konsole.

## Bilder

`bilder/<zustand>/1280x900-full.png` und `1030x900-full.png` für jeden Zustand der Tabelle, dazu `bilder/last/`.

## Offen für die Abnahme

1. **Rückfrage vor einer Lockerung:** die Spec verlangt nur die Zeile mit der Folge; Werte speichern sofort (Q21). Hier als Randfall eine Rückfrage an Ort und Stelle (`#rueckfrage`). **Empfehlung:** keine Rückfrage, nur die Zeile mit der Folge, wie bei den Werten; die Bestätigung von `full` gilt bei der Wahl des Profils (Q11, Tickets 40, 41), nicht beim Einstellen.
2. **Profil in der Vorschau:** die Wahl „Profil“ über dem Aufruf gibt es nur bei Codex (RPC). Bei Claude und `agy` zeigt der Aufruf Platzhalter (`--permission-mode <permission-mode>`), eine Abweichung im Profil sieht man dort nicht. **Empfehlung:** die Wahl „Profil“ auf jedem Weg mit Abbildung zeigen (Vorgabe: kein Profil, Platzhalter); nur die Zeile im Teil, kein neuer Vertrag (`cliCalls.preview` nimmt `profile` schon).
3. **Wert mit Shell:** Abweichungen gelten für das Profil mit und ohne Unterwahl `shell` (`profile-overrides.ts`); die Zeile mit Shell steht nur lesend unter dem Namen. Ändert man `--tools` in `approval`, gilt der Wert auch mit Shell, das Bash fällt dann weg. **Empfehlung:** so lassen und beim Bau (31) prüfen, ob die Abweichung nur die Zeile ohne Shell treffen soll; wenn ja, je Zeile eigene Abweichung im Speicher (`shell: true`).
4. **Ollama im Vertrag:** `ollama` ist kein `pathId`, der Teil liest die Abbildung im Fenster aus `src/shared`. **Empfehlung:** so lassen (nur lesend, statisch); kein eigener Vertrag.
5. **Feste Profile zugeklappt:** `read-only`, Codex, `claude.background` und Ollama beginnen zu, einstellbare offen. **Empfehlung:** so lassen; mit offenen Profilen wird der Chat von Claude rund 27 Zeilen lang.
6. **Codex `thread/start.sandbox`:** die RPC-Werte unter dem Aufruf (aus 09) zeigen mit Profil `full` `thread/start.sandbox "read-only"`, die Turn-Sandbox ist `workspaceWrite` (Q31). **Empfehlung:** prüfen, ob die Sandbox des Threads beim Bau (31) dem Profil folgen soll; nicht Teil dieses Blocks.
7. **Modi zur Wahl:** die Liste je Weg ist im Entwurf (`profile-view.ts`), nicht im Katalog; `default` (Chat) hat keinen Namen im Katalog und steht als `default`. **Empfehlung:** die Modi je Weg als Feld der Abbildung in `src/shared/cli-calls/` und für `default` einen Namen im Katalog.

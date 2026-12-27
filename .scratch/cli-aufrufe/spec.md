---
title: "CLI-Aufrufe"
epic: "integrations"
description: "Ein Modul startet jede Agenten-CLI, eines baut jeden Prompt; Aufruf, Profile, Prompttexte und Vorlagenvariablen sichtbar und mit Zurücksetzen einstellbar."
---

# CLI-Aufrufe

Stand: 2026-12-21 · entworfen nach den Antworten des Nutzers (Q1–Q9 zum Aufrufmodul, P1–P6 zum Prompt-Modul, Q10–Q17 zu Profilen, Bestätigung, Variablen, Ort und den übrigen Fragen; Q18–Q32 aus dem Interview vom 2026-12-22; Q33–Q41 aus der Abnahme der Clickdummies 24, 30, 37 vom 2026-12-22); nichts gebaut · ADR [0045](../../docs/adr/0045-ein-modul-fuer-alle-cli-aufrufe.md) (Aufrufe und Profile) und [0046](../../docs/adr/0046-ein-modul-fuer-alle-prompts.md) (Prompts und Vorlagenvariablen), beide angenommen am 21. Dezember 2026 · Inventare: [Aufrufe](research/inventar.md), [Prompts](research/prompt-inventar.md), [Profile](research/profile-inventar.md), [Variablen](research/variablen-inventar.md) · Tickets: [issues/](issues/)

Pläne in diesem Bereich: noch keiner unter `specs/`; diese Spec ist der Plan für alle vier Teile.

## Anforderungen des Nutzers (2026-12-21, wörtlich)

1. „we also need a proper overview on how we call claude, codex, gemini, etc., means what flags or input a cli gets. I also want that to be configurable, with a reset to default possible"
2. „CLI calls must go through a unified interface, all CLI calls must be consolidated into a proper service/class/module"
3. Am selben Tag zuvor: „remove save mode entirely and make it an option, default is off, with a notice about the consequences" (die Einstellung `claudeSafeMode` entsteht gerade; dieser Bereich nimmt sie als einen Richtlinienwert auf).
4. „I also want to consolidate on how we prompt , this should also become a unified service/class/module" (Abschnitt „Prompts (zweites Modul)“).
5. „we also need to be able to configure the profiles, this also need consolidation“; auf Nachfrage: gemeint sind die Berechtigungsprofile, nicht die Profile der Inbox-Agenten (Abschnitt „Berechtigungsprofile (drittes Teil)“).
6. „We also need to consolidate all template variables. In the settings we need a catalog for all available template variables, this catalog must be easily extendable. I also want to add branch, feature, etc. as template variable“ (Abschnitt „Vorlagenvariablen (viertes Teil)“).

## Problem

Es gibt kein gemeinsames Modul. Jeder Anbieter baut Argumente und Umgebung selbst und startet selbst (`spawn`, `execFile`, `printClaude`, `runClaude`, `claudeTerminal`); das Inventar zählt 17 Wege mit Datei und Zeile. Daraus folgen:

- **Uneinheitliche Isolation bei Claude.** Drei Wege laufen mit der Konfiguration des Nutzers (Commit-Vorschlag, `--bg`/Terminal, `claude-cli`), die übrigen isoliert, aber verschieden: der Chat mit `--safe-mode`, die Anbieter-Turns ohne.
- **Uneinheitliche Umgebung.** Codex-Kontingent und Antigravity erben die ganze Prozessumgebung, der Codex-Chat bekommt nur eine Allowlist.
- **Doppelte Programmsuche.** Zwei Suchen nach `agy` mit verschiedenen Ordnern (`gemini-provider/cli.ts:100`, `quota/index.ts:71`). Einstellbar ist nur der Pfad der Codex-Terminals (`providers/preferences.ts:114`).
- **Veraltete Kommentare.** „no MCP servers offered to the CLI“ in `claude-native/request.ts` stimmt nicht mehr.
- **Keine Übersicht.** Der Nutzer sieht nicht, womit Minimap eine CLI startet, und kann nichts davon ändern oder zurücksetzen.
- **Die Versionsprüfung kennt feste Flags.** Die Pflichtliste in `claude-native/protocol.ts:4-21` verlangt `--safe-mode` in `--help`, auch wenn ein Aufruf es nicht mehr nutzt.
- **Prompts an rund 18 Stellen**, mit vier Sprachwegen, fünf Varianten des Schutzes vor eingebetteten Anweisungen und sechs Arten zu kürzen, eine davon teilt Zeichen ([Prompt-Inventar](research/prompt-inventar.md)).
- **Zwei Profilsätze** (Chat und Turn) mit überlappender Bedeutung, je Anbieter im Adapter abgebildet und nicht einstellbar ([Profil-Inventar](research/profile-inventar.md)).
- **Fünf Ersetzungen für Platzhalter** mit eigenem Muster und eigener Regel für Unbekanntes; keine Liste der Variablen ([Variablen-Inventar](research/variablen-inventar.md)).

## Ziele

- Ein Modul startet jede Agenten-CLI und Minimaps eigene Prozesse für Agenten (MCP-Server, Inbox-Programm). Kein Adapter baut mehr selbst Argumente oder Umgebung.
- Ein Katalog je Anbieter und Weg (_Aufrufweg_) nennt jeden Eintrag: Argument, `-c`-Schlüssel, Wert in `--settings`, Umgebungsvariable. Jeder Eintrag ist `protocol` (fest) oder `policy` (einstellbar) oder `call` (je Aufruf von Minimap gesetzt).
- Der Nutzer sieht je Anbieter unter Einstellungen › Anbieter den Teil „Aufruf“: das gefundene Programm, den vollen Aufruf als Vorschau, die einstellbaren Werte, Felder für Zusatzargumente und Zusatzvariablen und „Zurücksetzen“ je Wert und je Anbieter.
- Die Vorschau ist derselbe Aufruf, der läuft: eine Zusammensetzung für Vorschau und Start.
- Eine Programmsuche je Anbieter, mit gewähltem Pfad je Anbieter und Zurücksetzen auf „automatisch“.
- Die Vorgaben sind das heutige Verhalten, Argument für Argument (mit `--safe-mode` aus, siehe Q5).
- Ein zweites Modul baut jeden Prompt: ein Katalog der Prompttexte in de und en, je Text überschreibbar mit Zurücksetzen, ein Eingabemodell, ein Schutzsatz, wörtliche Tests je Weg.
- Ein Profilmodell für alle Anbieter und Wege, dessen Abbildung je Anbieter im Aufrufkatalog steht und wie „Aufruf“ einstellbar ist.
- Ein Verzeichnis aller Vorlagenvariablen mit einer Ersetzung für alle Vorlagen, in den Einstellungen als Katalog sichtbar, mit einem Eintrag erweiterbar.

## Nicht-Ziele

- **Ollama** bleibt HTTP an `127.0.0.1`, ohne Prozess ([ADR 0029](../../docs/adr/0029-ollama-als-eigener-anbieter.md)). Seine Einstellungen (`ollamaPort`, `ollamaModel`, `ollamaContexts`) bleiben, wo sie sind; der Teil „Aufruf“ fehlt bei Ollama. Seine Prompts gehen durch das Prompt-Modul.
- **Keine Änderung an Dateien der Werkzeuge** (`settings.json`, `.codex/config.toml`, `~/.gemini/…`; [ADR 0028](../../docs/adr/0028-eigene-eintraege-in-projektdateien-von-agenten.md)). Abweichungen liegen nur in Minimaps Nutzerdaten und wirken nur auf Prozesse, die Minimap startet.
- **Protokollwerte sind nicht einstellbar** (`--output-format stream-json`, `app-server --listen stdio://`, `--permission-prompt-tool stdio` …). Sie stehen nur lesend da.
- **Keine Werte je Umgebung oder im Repository.** Die Abweichungen gelten app-weit auf diesem Rechner (Q1). Das gilt auch für Prompttexte und Profilabbildungen; Sitzungsvorlagen behalten ihre Orte (`.minimap/templates`, `userData/templates`).
- **Kein Angleichen nebenbei.** Die Migration (02–06) behält jeden heutigen Aufruf genau. Ob Umgebung und Isolation der Wege angeglichen werden, entscheidet Ticket 12 ausdrücklich.
- **Keine Werte je Chat.** Modell, Effort, die Wahl des Profils und Name wählt der Nutzer weiter im Chat oder Dialog; hier erscheinen sie nur als Platzhalter. Was ein Profil bei einem Anbieter bedeutet (seine Abbildung), wird dagegen einstellbar (drittes Teil).

## Modul

### Schichten

| Teil | Ort | Was |
|---|---|---|
| Katalog | `src/shared/cli-calls/` (`catalog.ts`, je Anbieter `claude.ts`, `codex.ts`, `antigravity.ts`, `minimap.ts`) | reine Daten: Aufrufwege und ihre Einträge, wie der Katalog der Agenten-API in `src/shared/agent-api/` |
| Zusammensetzung | `src/shared/cli-calls/compose.ts` | reine Funktion: Vorgabe + Abweichungen + Werte je Aufruf → Aufruf (`CallPlan`) oder `Refused<CliCallReason>` |
| Schema der Abweichungen | `src/shared/cli-calls/overrides.ts` | Valibot, Lesen mit Rückfall auf Vorgaben |
| Port | `src/main/ports/agent-cli.ts` (`AgentCli`) | Programm finden, über Pipes starten, einmal ausführen, Befehl für die PTY |
| Startdienst | `src/main/cli-calls/` (`createCliCalls`, Einstieg `index.ts`) | löst Programm und Umgebung auf, setzt zusammen, prüft, startet über den Port; liefert die Vorschau |
| Adapter | `src/main/adapters/platform/` (heutiges `claude-print-process.ts`, `win32-launch.ts`, `unix.ts`) | bleibt die eine Stelle für `spawn`, `.cmd`-Shim und Login-Shell; bekommt fertige Aufrufe |
| Vertrag | `src/shared/contract/cli-calls.ts` | `preview`, `program`, `safeMode`, `setOverride`, `resetOverride`, `changed`; schreibende Einträge nur `clients: ['window']` |

### Katalog

Ein Aufrufweg hat die Kennung `<anbieter>.<weg>`. Vorschlag nach dem Inventar:

| Anbieter | Wege |
|---|---|
| `claude` | `chat` (nativ, je Turn), `sealed-review`, `turn` („Agenten-Turn“: Autopilot, Inbox, Antwort nur lesend; ein Weg, Q6), `background` (`--bg` Start und Fortsetzen), `autopilot` (`--bg` des Autopiloten mit eigener Abbildung, Q45), `background-answer`, `terminal`, `sessions` (`agents --json`, `attach`, `stop`, `rm`), `probe` (`--version`, `--help`, `auth status --json`), `quota`, `commit-suggestion` |
| `codex` | `chat` (App Server je Gespräch), `probe` (mit `--help`, Q9), `terminal`, `quota` |
| `antigravity` | `turn`, `probe` (mit `--help`, Q9), `terminal`, `quota` |
| `minimap` | `mcp-server` (`--minimap-mcp-server=<art>`), `inbox` (Inbox-Programm `inbox --environment <pfad>`; Minimap startet es nie selbst, sondern schreibt den Aufruf in den Eintrag für Clients und in die MCP-Konfiguration der Inbox-Turns, siehe Migration) |

**Ein Weg „Agenten-Turn“ (Q6).** Autopilot, Inbox und Antwort nur lesend sind ein Weg `claude.turn` mit einem Satz Abweichungen. Was sie unterscheidet, ist das Profil (`read-only`, `edit`, `full`) und die MCP-Konfiguration; beides ist `call` und folgt der Verwendung.

Je Weg (`CallPath` in `src/shared/cli-calls/types.ts`) die Einträge in der Folge der Befehlszeile und, wo der Weg Profile anbietet, deren Abbildung als eigene Zeilen:

```ts
interface CallPath {
  id: string                   // '<anbieter>.<weg>'
  provider: 'claude' | 'codex' | 'antigravity' | 'minimap'
  mode: 'pipe' | 'run' | 'terminal'
  entries: CallEntry[]         // in der Folge der Befehlszeile
  profiles?: ProfileEntry[]    // die Abbildung der Profile (drittes Teil); ein anderes Profil ist `value-invalid`
  modes?: string[]             // Modi, auf die eine Abweichung der Abbildung den Modus setzen darf (Q16, Q41)
  profilesFrom?: string        // Weg, dessen Abbildung hier gilt (Q44: `claude.background` nimmt `claude.terminal`)
  // dazu `systems`, `input`
}

interface CallEntry {
  id: string                   // stabil, etwa 'setting-sources', 'safe-mode', 'config.windows.sandbox'
  kind: 'flag' | 'config' | 'settings-key' | 'env' | 'rpc' | 'argument'
  role: 'protocol' | 'policy' | 'call'
  name: string                 // Flag, Schlüssel oder Name der Variable
  default: CallValue           // 'present' | 'absent' | { value: string } | { value: string[] }
  label: keyof CliCallMessages['entries']   // Name im Katalog der Texte, de und en
  secret?: true                // Tokens: in der Vorschau gekürzt
  // dazu Regeln der Zusammensetzung: `help`, `gathers`, `dropWith`, `joined`, `takes`, `perCall`
}
```

Ein Eintrag trägt kein Profil. Ob ein anderer Wert als die Vorgabe die Isolation lockert, sagt jeder Richtlinieneintrag selbst (`loosens`: die Folge oder `false`; cli-aufrufe/55), gerechnet mit `callLoosening` in `src/shared/cli-calls/values.ts`, Wörter unter `cliCalls.view.consequences`, siehe Sicherheit; für die Abbildung der Profile `profileLoosening` (drittes Teil).

- `flag`: Argument der Befehlszeile (`--setting-sources ''`, `--safe-mode`).
- `config`: Codex `-c schlüssel=wert` (`windows.sandbox=unelevated`, `features.shell_snapshot=false` …); einstellbar wie ein Flag.
- `settings-key`: ein Wert im JSON von Claudes `--settings` (`disableAllHooks`, `autoMemoryEnabled`); einstellbar. `--settings` selbst ist Protokoll, sein Inhalt entsteht aus diesen Einträgen.
- `env`: Umgebungsvariable. Tokens, Tür, Endpunkt und `CODEX_HOME` sind `protocol` und gekürzt; die Allowlist (`launchEnvironment`, bei Claude `printEnvironment`) steht je Weg als Liste von Namen lesend da. Dazu kommen Zusatzvariablen des Nutzers je Weg (Q8, unten).
- `rpc`: Parameter im Protokoll statt in der Befehlszeile (Codex `approvalPolicy`, `sandbox`/`sandboxPolicy`). Nur lesend, in der Vorschau gezeigt; ihr Wert folgt dem gewählten Chat-Profil (Q7). Codex muss sie im Thread zurückmelden (`codex/runtime.ts:125-129`); eine Änderung bräche diese Prüfung.
- `argument`: Wörter ohne Flag, etwa ein Unterbefehl (`agy usage --json`); ihr Wert ist die Liste der Wörter.
- `call`: Werte, die Minimap je Aufruf setzt (Modell, Effort, Profil, Session-ID, `--resume`, Name, Prompt). In der Vorschau als Platzhalter (`<modell>`, `<prompt>`), nicht hier einstellbar.

### Zusammensetzung und Start

`composeCall(path, overrides, perCall)` setzt in dieser Folge zusammen: Protokolleinträge, Richtlinieneinträge (Vorgabe oder Abweichung: geändert oder entfernt), die Abbildung des gewählten Profils (drittes Teil), Werte je Aufruf, Zusatzargumente des Wegs (vor `--` und vor dem Prompt), Umgebung aus Allowlist, Zusatzvariablen des Wegs und Protokollvariablen (in dieser Folge; Protokollvariablen zuletzt, damit keine Zusatzvariable sie verdeckt). Ergebnis `CallPlan { program, args, env, stdin, mode }` mit `mode` `pipe` (Prozess mit stdin/stdout, etwa Chat, Turn, App Server), `run` (einmal ausführen, Ausgabe sammeln: Proben, `--bg`, Kontingent, Commit-Vorschlag) oder `terminal` (Befehl für die PTY: Terminal-Wege; die PTY bleibt beim Terminal-Vertrag, ADR 0026).

Der Startdienst nimmt `prepare(pathId, perCall)`, löst das Programm (Programmsuche) und die Umgebung auf, ruft `composeCall` und dann je `mode` den Port. Kein Weg geht über eine Shell; Argumente bleiben eine Liste (ADR 0007, `.cmd`-Shim wie heute).

**Eingabe kommt fertig.** Der Startdienst nimmt Prompt und stdin-Inhalt als fertigen Wert `ComposedInput` aus dem Prompt-Modul (zweites Teil); er und die Adapter bauen keinen Prompt. Für den Startdienst ist der Prompt undurchsichtig: Er setzt ihn an die Stelle, die der Weg nennt (stdin, Argument nach `--`, `--print=`, RPC `turn/start`), und prüft nur, dass die Art passt.

**Vorschau.** `preview(pathId)` nimmt dieselbe Zusammensetzung mit Platzhaltern für die Werte je Aufruf. Die eine Ausnahme von „gezeigt = gestartet“: Tokens stehen gekürzt (wie agenten-zugriff/15), Werte je Aufruf als Platzhalter. Zusatzvariablen stehen mit Namen und Wert da; ein Wert, den der Nutzer als geheim markiert, gekürzt. Die Vorschau entsteht im Hauptprozess, weil Programm und Umgebung nur dort bekannt sind.

**Was aus den früheren Ports wurde.** Die Programmsuche steht hinter `CallPrograms.locate`, der Start hinter `AgentCli` (`spawn`, `run`, `terminal`; `src/main/ports/agent-cli.ts`). Für Claude nehmen beide weiter die Plattform (`HostPlatform`: `locateClaude`, `printClaude`, `runClaude`, `claudeTerminal`); dort bleibt der Rückfall über die Login-Shell, wenn `claude` ein Alias oder eine Funktion ist (ADR 0007).

### Gründe

Ergebnisse, keine Ausnahmen. `CliCallReason` als geschlossene Menge:

- `program-missing`: kein Programm gefunden.
- `program-incompatible`: gewählter Pfad ist kein passendes Programm oder die Version ist zu alt.
- `flag-locked`: ein Zusatzargument, eine Zusatzvariable oder eine Abweichung trifft einen Protokolleintrag oder einen Wert je Aufruf (auch den Namen einer festen Umgebungsvariable wie `MINIMAP_AGENT_TOKEN`, `CODEX_HOME`, oder eine Variable der Allowlist, die Minimap selbst setzt); wird schon beim Speichern abgewiesen.
- `flag-unknown`: die installierte CLI nennt ein gesetztes Flag nicht in `--help` (Claude, Codex und `agy`, Q9).
- `value-invalid`: Wert passt nicht zum Eintrag (etwa leerer Wert für ein Flag mit Wert, ein Variablenname außerhalb `^[A-Za-z_][A-Za-z0-9_]*$`, NUL in einem Wert).
- `path-unsupported`: Weg gibt es auf diesem System nicht (Codex-Chat nur Windows x64 wie heute).

Gespeicherte Daten, die nicht passen, sind kein Grund: Sie fallen auf Vorgaben (Muster 2.12) und stehen im Protokoll als `cli-calls.invalid`.

### Versions- und Flagprüfung

Die Pflichtliste für `--help` entsteht aus der wirksamen Zusammensetzung: alle Protokolleinträge plus die Richtlinieneinträge und Zusatzargumente, die der Weg gerade setzt. Ein entferntes `--safe-mode` wird nicht mehr verlangt; ein Zusatzargument, das `--help` nicht nennt, ergibt `flag-unknown` vor dem Start. Die Mindestversion bleibt (Claude 2.1 ab Patch 346, Codex ab 0.175), ohne exakte Version (Erkennung über `--help`).

**Proben für Codex und `agy` (Q9).** Claude fragt `--help` wie heute. Codex und `agy` bekommen eine neue Probe `--help` (Codex für den Unterbefehl des Wegs, etwa `codex app-server --help`; `agy --help`), deren Ergebnis je Programm und Version im Speicher bleibt. Die Probe ist eine Ergänzung, nicht Teil der aufgezeichneten Grundlage aus 04/05. Geprüft wird „wo möglich“: Codex-`-c`-Schlüssel und Werte in `--settings` nennt keine Hilfe; sie werden nicht über `--help` geprüft, nur über `value-invalid` und das Verhalten der CLI. Liefert eine CLI keine lesbare Hilfe, gilt für ihre Zusatzargumente kein `flag-unknown`, und die Oberfläche zeigt „nicht prüfbar“ als Wort.

### Gespeicherte Abweichungen

Eigene Datei der App `cli-calls.json` (`APP_FILES.cliCalls`), weil die Werte mehr als eine Wahl sind (Rezept [Gespeicherte Einstellung](../../docs/howto/gespeicherte-einstellung.md)):

```json
{
  "version": 1,
  "programs": { "codex": "C:\\Users\\…\\codex.exe" },
  "paths": {
    "claude.chat": {
      "entries": { "safe-mode": "present", "setting-sources": "absent" },
      "extra": ["--add-dir", "../docs"],
      "env": [{ "name": "HTTPS_PROXY", "value": "http://127.0.0.1:3128" }],
      "profiles": { "workspace": { "permission-mode": { "value": "acceptEdits" } } }
    }
  }
}
```

- Lesen mit Valibot; ein ungültiger Eintrag fällt weg, der Rest bleibt. Eine Abweichung für einen Eintrag, den der Katalog nicht mehr kennt oder der jetzt `protocol` ist, wirkt nicht und fällt beim nächsten Schreiben weg.
- Ändert eine neue Minimap-Fassung eine Vorgabe, folgt ein nicht geänderter Wert der neuen Vorgabe; eine Abweichung bleibt.
- Zusatzargumente sind eine Liste, kein Shell-Text; die Oberfläche trennt die Eingabe in Wörter.
- **Zusatzvariablen (Q8)** sind Paare aus Name und Wert je Weg. Optional `secret: true` (Q14), dann gekürzt in Vorschau und Protokoll; der Wert steht wie die übrigen Nutzerdaten in `cli-calls.json`. Minimaps eigene Variablen (Tokens, Tür, Endpunkt, `CODEX_HOME`, `MINIMAP_*` aus `shared/env-catalog.ts`) bleiben fest und gekürzt; ein Name, der sie trifft, ergibt `flag-locked`.
- `profiles` hält Abweichungen der Profilabbildung je Weg und Profil (drittes Teil).
- Eine Änderung wirkt auf den nächsten Start. Laufende Prozesse bleiben, wie sie sind.

**Grundlage.** Die Migration (02–06) zeichnet den Stand nach der Arbeit an `claudeSafeMode` auf; bis 08 nimmt die Zusammensetzung diese Einstellung als Eingabe.

**Migration.** `claudeSafeMode` (Schlüssel in `SETTINGS`) wird der Eintrag `safe-mode` der Wege von Claude, die heute `--safe-mode` setzen (Chat, Prüfung, Proben, Kontingent). Hat `cli-calls.json` dazu nichts, gilt beim ersten Lesen der alte Schlüssel; danach steht der Wert nur noch in `cli-calls.json`. Der Pfad der Codex-Terminals (`file` in `providerSettings`) wird `programs.codex`. Beides kommt in `docs/breaking-changes.md`.

## Programmsuche

Eine Suche je Anbieter hinter `CallPrograms.locate`: Claude wie heute (Login-Shell unter macOS/Linux, ADR 0007; `claude.exe` vor `.cmd` unter Windows), Codex (`%APPDATA%/npm`, PATH), `agy` (PATH, `~/.gemini/antigravity-cli/bin`, `/opt/homebrew/bin`) für alle Wege, auch das Kontingent. Ein gewählter Pfad je Anbieter überspringt die Suche und wird wie heute geprüft (Version); „Zurücksetzen“ kehrt zu „automatisch“ zurück. Den Pfad liefert nur der lokale Dateidialog, nie die Seite (Regel aus `providers/preferences.ts`). Das ersetzt die getrennten Suchen nach `agy` und die eigene Einstellung der Codex-Terminals.

## Oberfläche

Einstellungen › Anbieter, je Anbieter (außer Ollama) ein Teil „Aufruf“:

- **Programm:** gefundener Pfad und Version, „Wählen …“, „Zurücksetzen“ (auf automatisch). Baut auf `ProviderExecutable.vue` und `ProviderCliStatus.vue` auf.
- **Weg:** Auswahl des Aufrufwegs.
- **Aufruf:** der volle Aufruf als Vorschau, nur lesend, kopierbar (Windows: PowerShell-Schreibweise, sonst POSIX-Shell, Q24); RPC-Werte von Codex darunter lesend, je gewähltem Profil. Alle Wege des Anbieters erscheinen, auch Proben (je Aufruf eine eigene Zeile), Sitzungsbefehle und Kontingent; Wege ohne einstellbaren Eintrag nur lesend (Q19). Die Spalte ist 860 px breit (Q20).
- **Werte:** je Richtlinieneintrag Name, Vorgabe, Zustand als Wort („Vorgabe“, „geändert“, „entfernt“), ändern, entfernen, „Zurücksetzen“. Protokolleinträge lesend und als „fest“ markiert. Vorbild `ProviderPolicyRows.vue`.
- **Profile:** je Profil des Wegs seine Abbildung (drittes Teil), gleich bedient wie die Werte.
- **Zusatzargumente:** ein Feld je Weg; ein Flag, das `--help` nicht nennt, trägt „unbekannt“, ohne lesbare Hilfe „nicht prüfbar“.
- **Zusatzvariablen:** Name und Wert je Zeile, mit „geheim“; das Fenster bekommt den Wert einer geheimen Variable nie, nur ob er gesetzt ist (Q22); Minimaps eigene Variablen stehen gekürzt und „fest“ darunter. Je Weg stehen nur die Namen der benutzten Variablen, mit Verweis auf Vorlagen › Variablen (Q23).
- **„Alle zurücksetzen“** je Anbieter.
- **Speichern:** einzelne Werte sofort, Zusatzargumente und Zusatzvariablen erst mit „Übernehmen“ (Q21). Der Modus des Weges `--bg` ist fest (Q28).

Zuerst ein Clickdummy (Ticket 09, angenommen in Q18). Keine erklärenden Sätze; nur die eine Zeile mit der Folge, wo die Isolation lockerer wird.

## Sicherheit

- Der Nutzer kann die Isolation lockern: `--setting-sources ''` entfernen liest `CLAUDE.md` und Einstellungen des Nutzers (Hooks nur, wo `disableAllHooks` fehlt; Messung agenten-zugriff/23), `autoMemoryEnabled` ändern liest das Gedächtnis, `--strict-mcp-config` entfernen lädt seine MCP-Server, `disableAllHooks` aus lässt Hooks laufen, `-c windows.sandbox` entfernen ändert die Sandbox. Neben so einem Wert steht genau eine Folge als Wort, etwa „liest Hooks“ (Q48: Wörter, keine Sätze). Nur wo die Folge echt ist; keine weiteren Hinweise. Der Text zu `--safe-mode` kommt aus der Arbeit an `claudeSafeMode`. `--safe-mode` gilt auf Chat, versiegelter Prüfung, Probe und Kontingent (Q29).
- **Wer schreiben darf:** Abweichungen, Zusatzargumente, Zusatzvariablen, Profilabbildungen, Prompttexte und Programmpfad nur aus dem Fenster (`clients: ['window']`). Weder Erweiterungs-Host noch CLI `minimap` noch Agenten-API dürfen sie setzen, sonst könnte ein Agent mit „Steuern“ seine eigene Isolation lockern.
- Tokens und geheime Zusatzvariablen erscheinen nie ungekürzt in Vorschau, Protokoll oder Oberfläche.
- Zusatzargumente und Zusatzvariablen gehen nie durch eine Shell.
- Unbeaufsichtigte Läufe (Autopilot, Inbox) bekommen dieselbe Zusammensetzung; die Antwort an Hintergrund-Sessions über 32 000 Bytes lehnt `too-large` ab (Q25); ein Grund wie `flag-unknown` hält den Lauf an und steht als Wort am Lauf.

## Migration der Wege

| Weg | heute | Ticket |
|---|---|---|
| `claude.chat`, `claude.sealed-review` | `adapters/claude-native/request.ts:76`, `sealed-review.ts`, Start `platform/claude-print-process.ts:159` | 02 |
| `claude.turn`, `background`, `background-answer`, `terminal`, `sessions`, `probe`, `quota`, `commit-suggestion` | `claude-provider/turns.ts:60`, `background-turns.ts:58`, `claude-cli/index.ts`, `shared/claude/claude-cli.ts:98`, `claude-native/protocol.ts:80`, `access.ts:43`, `quota/claude.ts:14`, `git/commit-suggest.ts:68` | 03 |
| `codex.*` | `codex/process.ts:54,185,118`, `protocol.ts:114`, `terminal.ts:44`, `quota/codex.ts:16` | 04 |
| `antigravity.*` | `gemini-provider/turns.ts:54`, `cli.ts:144`, `interactive.ts:28`, `quota/index.ts:99` | 05 |
| `minimap.*` | `shared/mcp/server-switch.ts:39`, `adapters/mcp-server-process.ts`; Inbox: `adapters/inbox-stdio/launch.ts` liest nur die Argumente; den Aufruf baut Minimap an zwei Stellen, beide für einen Client, der das Programm über stdio startet: im Eintrag für Clients (`ipc/routes/inbox-access.ts`, „Konfiguration“ im Inbox-Zugang) und in `--mcp-config` der Inbox-Turns von Claude (`claudeTurnCall` in `shared/cli-calls/claude-runs.ts`, den Aufruf setzt `claude-provider/turns.ts` zusammen, mit `MINIMAP_INBOX_TURN`). `provision` ruft Minimap nirgends auf. Beide nehmen den Weg `minimap.inbox` (06) | 06 |

Je Weg ein Test mit dem genauen heutigen Aufruf (Argumente, Umgebungsnamen, stdin), aufgezeichnet vor der Migration unter `fixtures/cli-aufrufe/`; die Tests aus dem Abschnitt „Tests mit festen Argumenten“ des Inventars bleiben grün ohne Änderung ihrer Erwartung. Den Wortlaut des Prompts in stdin oder im Argument behandeln diese Aufzeichnungen als undurchsichtigen Wert (`<prompt>`); den Wortlaut prüfen die wörtlichen Tests des Prompt-Moduls. Erst danach (07, 08) wirken Abweichungen.

## Prompts (zweites Modul)

Anforderung 4. Grundlage: [Prompt-Inventar](research/prompt-inventar.md). Das Modul baut jeden Text, der an ein Modell geht, und gibt ihn dem Startdienst (oder dem HTTP-Weg von Ollama, der PTY) fertig.

### Schichten

| Teil | Ort | Was |
|---|---|---|
| Eingabemodell | `src/shared/prompts/input.ts` | `PromptInput { text, references, images, skills }`: ein Modell für Nutzertext, Verweise (Pfad, Ausschnitt, Inhalt), Bilder (Art, Bytes) und Skills (ID, Anweisung) |
| Schutzsatz | `src/shared/prompts/guards.ts`, `clip.ts` | ein Satz Prüfungen für jeden Prompt, Kürzen an Zeichengrenzen |
| Katalog der Prompttexte | `src/shared/prompts/texts/{de,en}/*.ts`, Kennungen in `src/shared/prompts/texts/ids.ts` | jeder feste Wortlaut einmal je Sprache, mit Platzhaltern und gesperrten Teilen |
| Zusammensetzung | `src/shared/prompts/compose.ts` | rein: Weg + Teile + Sprache + Abweichungen → `ComposedInput` oder `Refused<PromptReason>` |
| Kodierer je Anbieter | `src/shared/prompts/encode/{claude,codex,antigravity,ollama,terminal}.ts` | nur, was das Format des Drahts verlangt |
| Dienst | `src/main/prompts/` (`createPrompts`) | liest Abweichungen und Sprache der App, gibt sie der Zusammensetzung; liefert dem Fenster Texte, Vorgaben und Zustand |
| Vertrag | `src/shared/contract/prompts.ts` | `texts`, `setOverride`, `resetOverride`, `changed`; schreibend nur `clients: ['window']` |

Die Zusammensetzung liegt in `src/shared`, weil auch der Renderer Prompts baut (Dokument-Prüfprompt in `renderer/src/preview/review-prompt.ts`, Vorschau der Sitzungsvorlagen); er bekommt die wirksamen Texte über den Vertrag.

### Prompttexte im Katalog (P1)

In den Katalog ziehen alle festen Wortlaute aus dem Inventar: die Entscheidung des Agenten-Turns (`turn.decision`), der Rahmen der Inbox (Rolle, „Allowed recipients:“, Werkzeugsatz; `agent-inbox/delivery-policy.ts:138`, `managed-context.ts`), die Anweisungen von Studio (Clickdummy, Recherche, Interview mit den Personas), Workflow-Assistent, Commit-Vorschlag, unabhängiger Prüfung, Systemprompt von Ollama, Dokument-Prüfprompt (`reviewPrompt`), Zusammenfassung der Mail (`nativeMail.summaryPrompt`), der Worktree-Absatz (`git/worktree-agent.ts`) und die wiederholten Bausteine (Schutz vor eingebetteten Anweisungen, „Lies zuerst CLAUDE.md …“, „eine Frage nach der anderen“). Die Texte, die heute im Katalog der UI stehen (`reviewPrompt`, `nativeMail.summaryPrompt`, `workflow.delivery.explainChanges`, `reworkPrompt`), ziehen aus `src/shared/i18n/` in den Katalog der Prompts; die UI-Texte bleiben dort.

Je Text:

```ts
interface PromptText {
  id: PromptTextId             // etwa 'turn.decision', 'inbox.frame', 'commit.suggest', 'block.untrusted'
  text: Record<Language, string>
  placeholders: readonly string[]   // gesperrt: müssen im überschriebenen Text bleiben
  locked?: readonly LockedPart[]    // gesperrt: Ausgabeschema, geparste Marker, Schutzblock (Q14)
  limit?: number                    // Zeichen
}
```

- **Überschreiben und Zurücksetzen.** Jeder Text ist lokal überschreibbar, je Sprache, und lässt sich auf die Vorgabe zurücksetzen. Abweichungen gelten je Sprache (Q14) und liegen in `userData/prompts.json` (`APP_FILES.prompts`, `version`, Valibot), wie `cli-calls.json` app-weit und nur auf diesem Rechner. Ungültige Einträge fallen auf die Vorgabe und stehen als `prompts.invalid` im Protokoll.
- **Gesperrt** sind Platzhalter, Ausgabeschemas (`DECISION_JSON`, `--json-schema`, die Schemas der Studio-Antworten) und Marker, die Minimap parst (Urteilswörter der unabhängigen Prüfung, `Zusatzänderung`, `Vorschlag`, `Korrektur`). Ein überschriebener Text, dem ein Platzhalter fehlt oder der einen gesperrten Teil ändert, wird beim Speichern abgewiesen (`placeholder-missing`, `placeholder-unknown`, `locked-part`, `too-large`).
- **Bausteine.** Wiederholte Sätze sind eigene Texte (`block.*`), die andere Texte über einen Platzhalter einbinden. Sitzungs- und Setup-Vorlagen behalten ihren eigenen, schon einstellbaren Weg (`.minimap/templates`, `userData/templates`, `setup-templates/`), nehmen aber dieselben Bausteine über Vorlagenvariablen (viertes Teil), etwa `{{baustein:claude-md-zuerst}}` (Name ist Vorschlag).
- Ändert eine neue Minimap-Fassung eine Vorgabe, folgt ein nicht überschriebener Text ihr; ein überschriebener bleibt, und die Oberfläche zeigt „Vorgabe geändert“ als Wort.

### Sprache (P2)

Jeder Text steht in de und en; die Sprache der App (`language` in den Einstellungen, `system` → Sprache des Systems) wählt eine. Der Text sagt dem Modell weiter, in der Sprache des Nutzers zu antworten. Geparste Marker bleiben fest in einer Sprache, gleich welche gewählt ist. Heute nur englische Texte (Inbox, Ollama, Commit-Vorschlag, Agenten-Turn) bekommen eine deutsche Fassung; mit Sprache `de` ändert sich damit der Wortlaut, als sichtbare Änderung der wörtlichen Tests (unten).

### Eingabemodell und Kodierer (P3)

Alle Wege nehmen dasselbe `PromptInput`. Kodierer übersetzen nur, was ihr Draht verlangt:

| Kodierer | Draht |
|---|---|
| `claude` | Blöcke für stream-json: Text, Verweis als JSON-Textblock, Bild base64, Skill als eingebettete Anweisung aus `SKILL.md` |
| `codex` | Eingabeelemente von `turn/start`: Text, Verweis als JSON + `\n`, Bild als Data-URL, `skill`-Element und `$name` statt `/name` |
| `ollama` | Nachrichten an `/api/chat`: System, Verweise als JSON-Zeilen; Bilder und Skills ergeben `unsupported-part` |
| `antigravity` | Wert von `--print=` bzw. `-i` |
| `terminal` | Text für PTY und Terminal-Start: Verweise als `@pfad`-Zeilen, Präfix `Skill <name>`, Bracketed Paste |

### Schutzsatz und Kürzen (P4)

Ein Satz für jeden Prompt, je Weg nur mit eigenen Grenzen:

- Steuerzeichen außer `\n` und `\t` und NUL: im Text des Nutzers an einen Agenten bei allen Anbietern entfernt, nie abgelehnt (P5, Vorgabe `USER_TEXT` in `shared/prompts/guards.ts`); abgelehnt (`control-character`) nur noch in festen Texten wie überschriebenen Prompttexten.
- `--`-Schutz für jeden Prompt als Argument (Claude `--bg`, Codex-Terminal, `agy -i` neu); Einzelwortschutz (Leerzeichen nach einem einzelnen Wort) für alle Argument-Wege.
- `!` und `/` am Anfang für die PTY wie heute (`app/workflow-prompt.ts`).
- Grenzen je Weg (Zeichen oder Bytes, wie heute); Überlauf je Weg `clip` oder `refuse` (`too-large`). Nutzertext an einen Agenten wird nie als Ganzes gekürzt, Überlänge ergibt `too-large` (P6); kürzen darf nur, wer weiß, was wegfallen kann (Inbox je Abschnitt, Diff des Commit-Vorschlags).
- **Kürzen immer an Zeichengrenzen** (Codepunkte, nie mitten in einem Ersatzpaar oder einer UTF-8-Folge), immer Kopf + Ende mit einer sichtbaren Marke `[…]` dazwischen; Vorbild `managed-context.ts`. Das ersetzt Ende-ab (Agenten-Turn), Ende-behalten (alte Inbox), Zeilengrenze (Commit) und den Schnitt bei 16 000 (`AGENTS.md`).
- `PromptReason` als geschlossene Menge: `empty`, `too-large`, `control-character`, `unsupported-part`, `invalid-reference`, `invalid-image`, `placeholder-missing`, `placeholder-unknown`, `locked-part`. Ergebnisse, keine Ausnahmen.

### Übergabe an den Startdienst

Der Agenten-Turn geht durch `composeTurnPrompt` (`src/shared/prompts/compose.ts`), die übrigen Wege durch den Kodierer ihres Anbieters; jeder gibt den fertigen Wert oder `Refused<PromptReason>`. `ComposedInput { kind: 'stdin-text' | 'stream-json' | 'argument' | 'rpc-items' | 'http-messages' | 'pty-text', value, schema? }` nennt die Art. Der Startdienst nimmt `ComposedInput` als Wert je Aufruf `<prompt>`, prüft, dass `kind` zum Weg passt, und setzt ihn ein. `schema` (`--json-schema`) kommt mit aus dem Prompt-Modul, weil es zum Text gehört. Der Startdienst kennt keinen Wortlaut; die Vorschau des Aufrufs zeigt `<prompt>`.

### Wörtliche Tests

Je Weg ein Test „genau der Text, der ans Modell geht“: `fixtures/prompts/<weg>/<fall>.<de|en>.txt` (bzw. `.json` für stream-json und RPC), verglichen Byte für Byte mit der Zusammensetzung und dem Kodierer. Hilfe `tests/unit/shared/prompts/golden.ts`; neu schreiben nur mit `UPDATE_GOLDEN=1`. Der erste Schritt (14) zeichnet den heutigen Text unverändert auf; jede gewollte Änderung (Kürzen, Sprache, Bausteine) erscheint als Unterschied in den Dateien desselben Commits. Ein Test prüft, dass jede `PromptTextId` in de und en steht und ihre Platzhalter in beiden Sprachen gleich sind.

### Reihenfolge der Migration

1. Fehler beim Kürzen des Agenten-Turns sofort beheben (13).
2. Eingabemodell, Schutzsatz, wörtliche Tests mit dem heutigen Text (14), Katalog mit Lader und Abweichungen (15).
3. Wege einzeln: Claude-Chat und Prüfung (16), Agenten-Turn (17), Inbox (18), Codex (19), Startprompts von Terminal und Hintergrund (20), Ollama (21), übrige feste Texte (22), Bausteine in Vorlagen (23).
4. Oberfläche (24, 25) im Reiter „Prompt-Texte“ von Einstellungen › Workflow › Vorlagen (Q13), Doku (26). Der Teil „Aufruf“ mit Flags und Profilen bleibt in Einstellungen › Anbieter.

Die Prompt-Tickets hängen nicht am Startdienst (02): Das Modul liefert zuerst den Text an die heutigen Adapter, und der Startdienst übernimmt `ComposedInput`, sobald er da ist.

## Berechtigungsprofile (drittes Teil)

Anforderung 5. Grundlage: [Profil-Inventar](research/profile-inventar.md). Entschieden in Q10, Q11 und Q16.

### Ein Profilmodell

Heute: Chat `read-only`, `approval` (mit `shell`), `workspace`, `bypass`; Turn `read-only`, `edit`, `full`. Entschieden (Q10): **ein Satz Kennungen, je Weg eine Teilmenge**; keine eigenen zusätzlichen Profile des Nutzers.

| Kennung | Bedeutung | Chat | Agenten-Turn |
|---|---|---|---|
| `read-only` | liest, schreibt nicht | ja | ja |
| `approval` | schreibt mit Rückfrage je Werkzeug, `shell` als Unterwahl | ja | nein (niemand fragt im Turn) |
| `workspace` | ändert Dateien im Arbeitsordner ohne Rückfrage | ja | ja (heute `edit`) |
| `full` | ohne Rückfrage, auch Befehle | ja (heute `bypass`) | ja |

`edit` heißt künftig `workspace`, `bypass` heißt `full`, weil sie dasselbe meinen; Agenten-Turns bieten `read-only`, `workspace`, `full`; ihre Abbildungen bleiben je Weg verschieden (Chat-`full` ohne die Regeln des Nutzers, Turn-`full` mit ihnen). Die gespeicherten Werte (`capability_profile` der Inbox-Agenten, Optionen gespeicherter Chats) werden beim Lesen umbenannt; der alte Name bleibt lesbar. Die Modi von `claude --bg` (Dialog „Neue Session“) und `agy -i` gehören ins Profilmodell (Q16): der Dialog bietet Profile an, die Abbildung setzt den Modus der CLI. Vorgabe: `read-only` → `plan`, `approval` → `manual`, `workspace` → `acceptEdits`, `full` → `bypassPermissions`; bei `agy -i` `read-only` → `plan`, `workspace` → `accept-edits`, `full` → `auto`. Claudes übrige Modi (`auto`, `dontAsk`) sind Werte, auf die der Nutzer eine Abbildung im Teil „Aufruf“ ändern kann, keine eigenen Profile.

### Abbildung im Aufrufkatalog

Was ein Profil je Anbieter und Weg bedeutet, steht im Aufrufkatalog als Zeilen `ProfileEntry` am Weg (`CallPath.profiles`, Daten in `src/shared/cli-calls/profiles.ts`). Eine Zeile setzt den Wert eines Eintrags des Wegs, solange ihr Profil gewählt ist:

```ts
interface ProfileEntry {
  profile: ProfileId              // 'read-only' | 'approval' | 'workspace' | 'full'
  entry: string                   // Kennung des Eintrags im Weg
  role: 'protocol' | 'policy'     // fest oder einstellbar (cli-aufrufe/29)
  value: CallValue | { source: 'user-rules' }   // „Nutzerregeln“: erst der Aufruf kennt den Wert
  shell?: true                    // gilt nur mit Shell (Unterwahl `shell` im Claude-Chat, Shell-Werkzeug bei Codex)
}
```

Abweichungen stehen je Zeile unter `paths.<weg>.profiles.<profil>` bzw. `<profil>+shell` (Q42). Die Folge einer Abweichung, die lockert, rechnet `profileLoosening` (`src/shared/cli-calls/profile-loosening.ts`) gegen die Vorgabe der Zeile: eine geschlossene Menge `mode`, `tools`, `asks`, `folder`, `other` (`PROFILE_CONSEQUENCES`), im Zweifel `other`; ihre Wörter stehen unter `cliCalls.loosens` (Q48). Ob `full` warnt und bestätigt wird, hängt nie davon ab.

- **Claude-Chat:** `--permission-mode`, `--tools`, `--disallowedTools`, `--settings.permissions` (`ask`, `allow`, `deny`) je Profil.
- **Agenten-Turn Claude:** `--permission-mode`, `--tools`, Regeln in `--settings`; Turn-`full` nimmt die Regeln aus `settings.json` des Nutzers zur Laufzeit (`turn-settings.ts:109`), als Wert mit Quelle „Nutzerregeln“, nicht als fester Text.
- **Antigravity:** `--mode` je Profil.
- **Codex:** `approvalPolicy`, `sandboxPolicy` je Profil, Art `rpc`, nur lesend (Q7).
- **Ollama:** welche Werkzeuge angeboten werden, als Zeilen `OLLAMA_PROFILES` (`profiles.ts`, unter der Kennung `ollama` über `profileTable`, Q16), ohne Weg mit Prozess; nur lesend im Teil des Anbieters Ollama in Einstellungen › Anbieter.

**Fest bleibt, was das Protokoll prüft:** Claude muss im `init` den Modus melden, den die Abbildung setzt (`request.ts:56`); die Prüfung nimmt den wirksamen Wert, nicht den festen. `--restricted` fällt mit `bypassPermissions` weg (`request.ts:89-91`), als Regel der Zusammensetzung. Codex muss `sandbox` und `approvalPolicy` zurückmelden (`runtime.ts:125-129`); deshalb dort nur lesend.

**`read-only` bleibt lesend (Q16: nicht einstellbar).** Inbox (Postfächer, Austausch, Entwurf), Studio und Antwort nur lesend verlassen sich darauf (`profile-writer.ts:43`, `exchange.ts:185`, `dispatch-plan.ts:87,109`, `continuation.ts:92`, `read-only-reply.ts:69`), ebenso die Regel `readOnly` der Umgebung (`provider-policy.ts:41-53`). Die Einträge, die Schreiben sperren (keine Schreibwerkzeuge, `deny`, Planmodus, Sandbox `readOnly`), sind in `read-only` `protocol`; eine Abweichung, die dort Schreiben erlaubt, ergibt `flag-locked`. Lockern lassen sich nur die übrigen Profile; dann steht die Folge als Wort daneben (`profileLoosening`).

**`full` wird bestätigt (Q11).** Heute: angeboten nur bei bestätigtem Merkmal `bypass`, Warnung `bypassHint`/`bypassWarning`, rot in Dialog und Zusammenfassung; die Wahl setzt das Profil sofort (`use-native-options.ts:111-113`). Künftig fragt die Wahl von `full` einmal je Session nach, an Ort und Stelle (kein Dialog des Systems), bevor sie wirkt; bis zur Bestätigung bleibt das vorige Profil. Dasselbe gilt im Dialog „Neue Session“ bei jedem Start mit `full` und beim Speichern eines Inbox-Agenten mit `full` (Q16). Eine Abweichung der Abbildung nimmt Warnung und Bestätigung nie weg (Tickets 40, 41).

### Speicher und Oberfläche

Abweichungen in `cli-calls.json` unter `paths.<weg>.profiles.<profil>`, gleiche Regeln wie die übrigen Abweichungen (Valibot, Rückfall, nur aus dem Fenster, Zurücksetzen je Wert, je Profil und mit „Alle zurücksetzen“). Im Teil „Aufruf“ je Weg ein Block „Profile“ mit der Abbildung je Profil und demselben Zustand als Wort. Die Wahl des Profils bleibt im Chat und Dialog.

Tickets: 27 (Grilling, erledigt), 28 (Abbildung im Katalog, genau wie heute), 29 (einstellen und zurücksetzen), 30 (Clickdummy), 31 (Oberfläche), 32 (Doku), 40 (Bestätigung von `full` im Chat), 41 (Bestätigung im Dialog und im Inbox-Profil).

## Vorlagenvariablen (viertes Teil)

Anforderung 6. Grundlage: [Variablen-Inventar](research/variablen-inventar.md). Entschieden in Q12, Q13 und Q17.

### Ein Verzeichnis, eine Ersetzung

| Teil | Ort | Was |
|---|---|---|
| Verzeichnis | `src/shared/template-variables/registry.ts`, je Kontext eine Datei (`ticket.ts`, `feature.ts`, `epic.ts`, `session.ts`, `worktree.ts`, `git.ts`, `environment.ts`, `app.ts`) | jede Variable einmal |
| Ersetzung | `src/shared/template-variables/substitute.ts` | eine reine Funktion für alle Vorlagen |
| Kontext | `TemplateContext` | die Daten, die der Aufrufer schon hat (Ticket, Feature, Epic, Worktree, Git, Umgebung, Anbieter, Modell, Sprache, Datum); Git-Werte liest der Hauptprozess und gibt sie mit |

Je Variable:

```ts
interface TemplateVariable {
  id: string                         // stabil, etwa 'branch'
  names: { de: string; en: string }  // beide gelten in jeder Vorlage, wie heute
  aliases?: readonly string[]        // alte Namen, etwa 'name'
  description: MessageKey            // Text im Katalog der UI, de und en
  context: 'ticket' | 'feature' | 'epic' | 'session' | 'worktree' | 'git' | 'environment' | 'app' | 'provider'
  uses: readonly TemplateUse[]       // wo verfügbar: Sitzungsvorlage je Art, Setup-Vorlage, Prompttext, Zusatzargument, Zusatzvariable
  resolve(context: TemplateContext): string | undefined
}
```

`substitute(text, use, context) → { text, unknown: string[] }` erkennt `{{name}}` (de, en oder Alias). **Grammatik der Namen:** Kleinbuchstaben, Ziffern und `-` (`^[a-z][a-z0-9-]*$`, heute nur `\w+`), dazu ein Präfix `baustein:` für Bausteine des Prompt-Katalogs; die Workflow-Knoten behalten `quelle.feld`. Ein Name außerhalb der Grammatik ist Text, keine Variable. Sie setzt den Wert ein und lässt **Unbekanntes stehen wie heute**; `unknown` nennt es für Vorschau und Prüfung. Eine bekannte Variable ohne Wert im Kontext ergibt einen leeren Text (wie heute `branch` ohne Worktree); Leerraum am Zeilenende, den sie hinterlässt, fällt weg (Regel aus `worktree-agent.ts`). Die heutigen Formatierungen der Werte (`referenzen` mit Überschrift, `beschreibung` mit Wort, `datei` als `@pfad` in der freien Session) wandern in die Resolver, unverändert.

Die Ersetzung nehmen: Sitzungs- und Einstiegsvorlagen (`workflow/prompt.ts`), Worktree (`worktree-agent.ts`, `direct-start.ts`), Setup-Vorlagen (`setup/templates.ts`), Prompttexte (zweites Teil, dort mit gesperrten Platzhaltern) und Zusatzargumente und Zusatzvariablen des Aufrufs (erstes Teil, nur Variablen ohne Ticketinhalt mit `uses` `cli`: `projekt`, `umgebung`, `branch`, `base`, `anbieter`, `modell`, `datum`, `sprache`; Q17). Die Workflow-Knoten (`{{quelle.feld}}`, `shared/workflows/bindings.ts`) behalten ihren Namensraum und ihre Regel „unbekannt → kein Start“, gehen aber durch dieselbe Funktion mit einem Resolver für `start.*` und `vars.*`. Pflichtplatzhalter (`config.ts:364-387`) werden Felder von `uses`.

**Einfach erweiterbar** heißt: eine neue Variable ist ein Eintrag im Verzeichnis, ein Resolver und ein Text im Katalog der UI. Ein Test prüft für jede Variable: Namen in de und en, keine Kollision mit einer anderen (auch nicht über Aliase), Beschreibung in beiden Sprachen, ein Resolver, mindestens ein `uses`, und ein Beispielwert aus einem festen Kontext unter `fixtures/vorlagenvariablen/`.

### Neue Variablen (Q12)

| de | en | Wert | Kontext |
|---|---|---|---|
| `branch` | `branch` | aktueller Branch, überall wo ein Git-Repository ist (im Worktree der Branch des Worktrees) | git |
| `base` | `base` | Basis: im Worktree die Basis, sonst der Hauptzweig (`main`, `origin/HEAD`) | git |
| `feature` | `feature` | Titel des Features | feature, ticket |
| `feature-ordner` | `feature-folder` | Ordner des Features | feature, ticket |
| `epic-titel` | `epic-title` | Titel des Epics; `epic` bleibt die ID | epic, feature, ticket |
| `projekt` | `project` | Name des Projekts (Ordner der Umgebung); vereint `{{project}}` der Setup-Vorlagen | environment |
| `umgebung` | `environment` | Pfad der Umgebung | environment |
| `datum` | `date` | heutiges Datum, ISO | app |
| `sprache` | `language` | Sprache der App (`de`, `en`) | app |
| `anbieter` | `provider` | Anbieter der Session | provider |
| `modell` | `model` | gewähltes Modell | provider |
| `ticket-titel` | `ticket-title` | Titel des Tickets | ticket |
| `ticket-status` | `ticket-status` | Status des Tickets (erstes Wort) | ticket |
| `ticket-typ` | `ticket-type` | Typ des Tickets | ticket |
| `spalte` | `column` | Spalte des Boards | ticket |

`name` bleibt als Alias (im Feature dessen Titel, im Epic dessen Titel); `ticket` behält beide heutigen Bedeutungen. Die Liste ist entschieden (Q12), `branch` und `base` gelten auch außerhalb von Worktrees. Erweiterungen tragen in der ersten Fassung keine Variablen ein.

### Oberfläche

Einstellungen › Workflow › Vorlagen bekommt drei Reiter (Q13): „Vorlagen“ (die Sitzungsvorlagen wie heute), „Prompt-Texte“ (zweites Teil) und „Variablen“: ein lesender Katalog aller Variablen mit Namen (de, en, Aliase), Beschreibung, wo verfügbar, und einem Beispielwert aus der aktuellen Umgebung (leer, wo der Kontext fehlt, etwa kein Ticket gewählt). Der Entwurf einer Vorlage hebt bekannte Variablen hervor und markiert unbekannte als Wort „unbekannt“. Zuerst ein Clickdummy (37).

Tickets: 33 (Grilling, erledigt), 34 (Verzeichnis und Ersetzung, genau wie heute), 35 (Workflow-Knoten, Prompttexte, Zusatzargumente), 36 (neue Variablen), 37 (Clickdummy), 38 (Oberfläche), 39 (Doku).

## Entscheidungen (2026-12-21)

- **Q1 Ebene:** app-weit, je Anbieter und Aufrufweg, nur auf diesem Rechner. (Antwort im Grilling, empfohlen.)
- **Q2 Programmsuche:** gehört ins Modul, ein Pfad je Anbieter mit Zurücksetzen auf automatisch; ersetzt die Einstellung der Codex-Terminals. (Antwort im Grilling, empfohlen.)
- **Q3 Ort:** Einstellungen › Anbieter, je Anbieter ein Teil „Aufruf“. (Antwort im Grilling, empfohlen.)
- **Q4 Umfang:** Richtlinienwerte einstellbar, Protokollwerte fest und lesend; je Richtlinienwert Vorgabe, ändern, entfernen; ein freies Feld für Zusatzargumente je Weg; Zurücksetzen je Wert und je Anbieter. (Antwort im Grilling, empfohlen.)
- **Q5 `--safe-mode`:** keine Antwort im Grilling, sondern die Anweisung des Nutzers vom selben Tag (Anforderung 3): eine Option, Vorgabe aus, mit Hinweis auf die Folgen. Hier ein Richtlinieneintrag `safe-mode` mit Vorgabe „entfernt“.
- **Q6 Agenten-Turn:** Autopilot, Inbox und Antwort nur lesend von Claude sind ein einstellbarer Weg `claude.turn` („Agenten-Turn“); das Profil unterscheidet sich weiter je Verwendung. (Antwort im Grilling, empfohlen.)
- **Q7 RPC-Werte von Codex:** `approvalPolicy` und `sandbox`/`sandboxPolicy` nur lesend, in der Vorschau gezeigt, folgen dem Chat-Profil. (Antwort im Grilling, empfohlen.)
- **Q8 Zusatzvariablen:** ja, Paare aus Name und Wert je Weg; Minimaps eigene Variablen (Tokens, Tür, Endpunkt) bleiben fest und gekürzt. (Antwort im Grilling, empfohlen.)
- **Q9 Unbekannte Flags:** Prüfung über `--help`, wo möglich; Claude wie heute, Codex und `agy` bekommen eine Probe `--help`; ein Flag, das dort fehlt, wird vor dem Start mit `flag-unknown` abgewiesen. (Antwort im Grilling, empfohlen.)
- **P1 Prompttexte:** ein Katalog aller festen Wortlaute (de/en in der App), je Text lokal überschreibbar mit Zurücksetzen; Platzhalter und Ausgabeschemas gesperrt; Sitzungs- und Setup-Vorlagen behalten ihren Weg und nehmen Bausteine aus dem Katalog. (Antwort im Grilling, empfohlen.)
- **P2 Sprache:** jeder Text in de und en, die Sprache der App wählt; das Modell antwortet weiter in der Sprache des Nutzers; geparste Marker bleiben fest. (Antwort im Grilling, empfohlen.)
- **P3 Eingaben:** ein Eingabemodell (Text, Verweise, Bilder, Skills) mit kleinen Kodierern je Anbieter. (Antwort im Grilling, empfohlen.)
- **P4 Schutz:** ein Schutzsatz für jeden Prompt, Kürzen an Zeichengrenzen mit Kopf, Ende und `[…]`, geschlossene Gründe. (Antwort im Grilling, empfohlen.)
- **P5 Nutzertext:** Alle Anbieter behandeln Nutzertext gleich: Steuerzeichen entfernen, \r\n zu \n, nur Überlänge ablehnen. Ein Text nur aus Leerraum geht durch, außer beim nativen Chat von Claude (die Messages-API weist ihn ab) und bei `turn/steer` (nichts umzulenken). Gilt für Codex (`turn/start`, `turn/steer`), Claude (nativer Chat), Ollama und den Agenten-Turn (Claude, Antigravity; dort mit ihm auch die Inbox und die nur lesenden Antworten); eine Vorgabe `USER_TEXT` im Schutzsatz, ein Test über alle Kodierer. Die Grenze bleibt je Weg; Überlänge lehnen alle ab, auch der Agenten-Turn (P6). (Entscheidung des Nutzers, 2026-12-21.)
- **P6 Überlänge im Agenten-Turn:** Der Agenten-Turn lehnt Überlänge mit `too-large` ab, statt zu kürzen; die Inbox kürzt weiter je Abschnitt in ihrem Budget. Die Budgets der Inbox passen mit `turn.decision` unter die Grenze des Turns (`TURN_LIMIT_BYTES`, 64 KiB); `too-large` reicht als Grund bis zur Oberfläche: Autopilot (Ursache am Ticket), Studio (Entwurf, Interview), Workflow-Assistent, Zustellung der Inbox. (Entscheidung des Nutzers, 2026-12-21.)
- **Q10 Profilmodell:** ein Satz mit Teilmengen je Weg, Kennungen `read-only`, `approval`, `workspace`, `full`; Agenten-Turns bieten `read-only`, `workspace`, `full`; `edit` → `workspace`, `bypass` → `full`; keine eigenen zusätzlichen Profile. (Antwort im Grilling, empfohlen.)
- **Q11 Bestätigung von `full`:** einmal je Session, an Ort und Stelle (kein Dialog des Systems), bevor die Wahl wirkt. (Antwort im Grilling, empfohlen.)
- **Q12 Vorlagenvariablen:** die ganze vorgeschlagene Liste (`branch`, `base`, `feature`, `feature-ordner`, `epic-titel`, `projekt`, `umgebung`, `datum`, `sprache`, `anbieter`, `modell`, `ticket-titel`, `ticket-status`, `ticket-typ`, `spalte`); `branch`/`base` auch außerhalb von Worktrees; Unbekanntes bleibt stehen wie heute; Erweiterungen tragen in der ersten Fassung keine Variablen ein. (Antwort im Grilling, empfohlen.)
- **Q13 Ort:** Prompttexte und Variablenkatalog in Einstellungen › Workflow › Vorlagen neben den Sitzungsvorlagen, Reiter „Vorlagen“, „Prompt-Texte“, „Variablen“; „Aufruf“ mit Flags und Profilen bleibt in Einstellungen › Anbieter. (Antwort im Grilling, empfohlen.)
- **Q14 Kleinere Fragen:** die übrigen offenen Fragen gelten nach dem Vorschlag der Spec (Liste unter „Offene Fragen“); die Schreibenden setzen sie so um. (Anweisung des Nutzers.)
- **Q15 ADRs:** ADR 0045 und ADR 0046 wie geschrieben angenommen. (Antwort im Grilling, empfohlen.)
- **Q16 Rest der Profile:** `read-only` nicht einstellbar; Modi des Dialogs „Neue Session“ (`--bg`) und von `agy -i` gehören ins Profilmodell; die Abbildung von Ollama steht im Katalog; die Bestätigung von `full` gilt auch im Dialog „Neue Session“ (bei jedem Start) und beim Speichern eines Inbox-Agenten mit `full`. (Antwort im Grilling, empfohlen.)
- **Q17 Variablen im Aufruf:** Zusatzargumente und Zusatzvariablen dürfen Variablen ohne Ticketinhalt nehmen (`projekt`, `umgebung`, `branch`, `base`, `anbieter`, `modell`, `datum`, `sprache`), keine Variablen aus Ticket oder Feature. (Antwort im Grilling, empfohlen.)
- **Q18 Clickdummy „Aufruf“ (09):** wie gebaut angenommen (Klickdummy unter `.scratch/cli-aufrufe/prototype/aufruf/`); Abweichungen nur nach Q19–Q24. (Entscheidung des Nutzers, 2026-12-22.)
- **Q19 Wege im Aufruf:** alle Wege eines Anbieters erscheinen, auch Proben, Sitzungsbefehle und Kontingent; Wege ohne einstellbaren Eintrag nur lesend. Proben zeigen je Aufruf eine eigene, echte Zeile statt der Vereinigung aller Wörter. (Entscheidung des Nutzers, 2026-12-22.)
- **Q20 Breite:** die Spalte von „Aufruf“ ist 860 px breit wie „Vorlagen“. (Entscheidung des Nutzers, 2026-12-22.)
- **Q21 Speichern:** einzelne Werte speichern sofort; Zusatzargumente und Zusatzvariablen erst mit „Übernehmen“. (Entscheidung des Nutzers, 2026-12-22.)
- **Q22 Geheime Werte:** das Fenster bekommt den Wert einer geheimen Zusatzvariable nie, nur ob er gesetzt ist; Bearbeiten ersetzt ihn, gelesen wird er nicht zurück. (Entscheidung des Nutzers, 2026-12-22.)
- **Q23 Variablen im Aufruf:** „Aufruf“ zeigt je Weg nur die Namen der dort benutzten Variablen, jeder mit Verweis auf seinen Eintrag in Vorlagen › Variablen; die volle Liste steht nur im Reiter. (Entscheidung des Nutzers, 2026-12-22.)
- **Q24 Kopierzeile:** unter Windows in PowerShell-Schreibweise, sonst POSIX-Shell. (Entscheidung des Nutzers, 2026-12-22.)
- **Q25 Antwort an Hintergrund-Sessions:** über 32 000 Bytes wird sie mit `too-large` abgelehnt wie der Agenten-Turn (P6), nicht mehr gekürzt. (Entscheidung des Nutzers, 2026-12-22.)
- **Q26 Variablen in Zusätzen:** jeder Weg füllt Variablen in Zusatzargumenten und -variablen, auch Fortsetzen und Anhängen; kennt ein Weg eine Variable nicht, lehnt er sie dort ab, und die Vorschau zeigt das als Wort. Ein Argument, das nur aus einer leeren Variable besteht, fällt weg; der Aufruf läuft. (Entscheidung des Nutzers, 2026-12-22.)
- **Q27 Einrichtungstext des Issue-Trackers (39):** verweist auf den Variablenkatalog erst zusammen mit dem Reiter „Variablen“ (38), mit einer Erhöhung der Vorlagenversion. (Entscheidung des Nutzers, 2026-12-22.)
- **Q28 Modus im Hintergrund:** auf dem Weg `--bg` legt das Profil den `--permission-mode` fest, nicht einstellbar; auf den anderen Wegen bleibt er einstellbar, auch auf `claude.terminal` und `claude.turn`. Antworten an Hintergrund-Sessions prüfen gegen den wirksamen Aufruf: Der Modus der `respawnFlags` muss dem wirksamen `--permission-mode` von `claude.turn` in `read-only` oder `full` mit den gespeicherten Abweichungen entsprechen; `--setting-sources ''`, `--strict-mcp-config` und `--settings` bleiben fest. (Entscheidungen des Nutzers, 2026-12-22.)
  - **Abweichung, vom Nutzer am 2026-12-25 bestätigt (agent-inbox/62):** Für Läufe des Autopiloten, den einzigen Weg der Antwort, gilt die Prüfung gegen `claude.turn` nicht mehr. Keine Session, die Minimap mit `--bg` startet, hat dessen Isolation; die Prüfung wies deshalb jede ab. Es gilt der Lauf im Speicher als Herkunft. Claude übernimmt die gespeicherten Optionen unverändert, Minimap ergänzt keine und setzt „Alles erlauben“ nie ohne Nutzer fort.
- **Q29 Sicherer Modus:** gilt auf Chat, versiegelter Prüfung, Probe und Kontingent, wie die Spec sagt; der Code zieht nach. (Entscheidung des Nutzers, 2026-12-22.)
- **Q30 Gewähltes Programm:** `agy.cmd` gilt unter Windows als gültige Wahl (Start über das Ziel des Shims, nicht über die Shell (wie Claude, ADR 0007); ein Shim ohne lesbares Ziel ist `program-incompatible`); ein gewähltes Codex unter 0.175 ist `program-incompatible`. (Entscheidung des Nutzers, 2026-12-22.)
- **Q31 Codex App-Server:** das Profil `full` („Ohne Rückfragen“) zeigt für den Codex-App-Server in der Vorschau `workspaceWrite` mit `approvalPolicy: never` wie `workspace`, nicht `readOnly`; Codex bietet `full` zur Laufzeit nicht an. (Entscheidung des Nutzers, 2026-12-22.)
- **Q32 Codex `-c`:** fest bleiben `model_provider`, die sechs Felder `model_providers.*` und `shell_environment_policy.exclude`; einstellbar sind die Wiederholungen, `windows.sandbox`, `unified_exec` und `shell_snapshot` (04). (Entscheidung des Nutzers, 2026-12-22.)
- **Q33 Abnahme der Clickdummies:** die drei Clickdummies sind abgenommen wie gebaut: Prompt-Texte (`prototype/prompttexte/`, Ticket 24 → Oberfläche 25), Variablen (`prototype/variablen/`, 37 → 38) und Profile im Teil „Aufruf“ (`prototype/profile/`, 30 → 31). (Entscheidung des Nutzers, 2026-12-22.)
- **Q34 Prompt-Texte, gesperrte Teile:** Platzhalter und gesperrte Teile stehen als Marken unter dem Feld und zeigen beim Tippen „fehlt“ oder „unbekannt“; gesperrt wird erst beim Speichern, das mit dem Grund (`placeholder-missing`, `placeholder-unknown`, `locked-part`) abweist. `block.untrusted` ist ganz schreibgeschützt. Das Kriterium „sichtbar, aber nicht bearbeitbar“ der Tickets 24 und 25 gilt in dieser Form. (Entscheidung des Nutzers, 2026-12-22.)
- **Q35 Variablen, „gilt hier nicht“:** eine bekannte Variable, die in der gewählten Vorlage nicht gilt (etwa `{{tickets}}` in einer Sitzungsvorlage), zeigt das eigene Wort „gilt hier nicht“ mit Verweis auf ihren Katalogeintrag; „unbekannt“ bleibt für Namen, die das Verzeichnis nicht kennt. Das ändert Q12, das nur „unbekannt“ nennt. (Entscheidung des Nutzers, 2026-12-22.)
- **Q36 Profile, Lockerung:** keine Rückfrage vor einer Abweichung, die ein Profil lockert; es bleibt die Zeile mit der Folge. Die Bestätigung von `full` gilt bei der Wahl des Profils (Q11), nicht beim Einstellen einer Abweichung. (Entscheidung des Nutzers, 2026-12-22.)
- **Q37 Profile, Wahl in der Vorschau:** die Vorschau im Teil „Aufruf“ bietet die Wahl „Profil“ auf jedem Weg mit Abbildung, nicht nur bei Codex (Vorgabe: kein Profil, Platzhalter); nur die Zeile im Teil, kein neuer Vertrag (`cliCalls.preview` nimmt `profile` schon). (Entscheidung des Nutzers, 2026-12-22.)
- **Q38 Reihenfolge des Baus:** 38 und 25 jetzt; 38 baut die gemeinsame Reiterleiste (Vorlagen · Prompt-Texte · Variablen, `.segmented` mit `role="tablist"`) in `SettingsTemplates`; 31 erst nach 10. (Entscheidung des Nutzers, 2026-12-22.)
- **Q39 Prompt-Texte, übrige Fragen nach Empfehlung:** ausdrückliches „Speichern“ je Text und Sprache; Kennungen statt eigener Namen; Marken statt Editor mit Dekorationen; kein `maxlength`, der Zähler wird rot und „Speichern“ gibt `too-large`; „Vorgabe“ und „Neue Vorgabe“ ohne Diff; Geltung „Dieser Rechner“ im Reiter „Prompt-Texte“; Reiter als `.segmented` einmal in `SettingsTemplates.vue` für beide Tickets; `unsaved` als Wort am Text; `ollama.result.*` als eigene Gruppe „Ollama: Werkzeugergebnisse“; Sprache des Texts nicht merken. Der Reiter „Prompt-Texte“ bleibt versteckt, bis 25 ihn füllt. (Entscheidung des Nutzers, 2026-12-22.)
- **Q40 Variablen, übrige Fragen nach Empfehlung:** Gruppen je Kontext mit drei Spalten; Liste unter dem Feld statt Farbe im Text („hebt hervor“ so verstanden); `spezifikation` ohne Feature wie der Resolver („die Dokumentation zum Feature“); Beispielwerte aus dem gewählten Ticket ohne Auswahl im Reiter; `tickets`/`section` in Einrichtung und Agenten-Datei wie gebaut; Gruppe „Bausteine“ als letzte erst mit 25, nicht in 38; Tafel Einstieg → Ort (`USE_OF_ENTRY`) beim Bau neben `templateEntries` in `src/shared/workflow/templates.ts` mit Test; Filter Text und „Verfügbar in“ bleiben; ein Kontext für alle Gruppen, je Variable mit dem ersten Ort ihrer `uses` aufgelöst (Ticket vor Feature vor Epic); „unbekannt“ rot wie im Aufruf (`.state.error`); Reiter mit `KeepAlive`, damit Auswahl und Entwurf bleiben; Verweise über Anker `variable-<id>` und `page.open('workflow-templates','variable-<id>')` (Q23); „Prompt-Texte“ bis 25 ausgeblendet. (Entscheidung des Nutzers, 2026-12-22.)
- **Q41 Profile, übrige Fragen nach Empfehlung:** Abweichungen gelten für das Profil mit und ohne `shell`, die Zeile mit Shell steht lesend, beim Bau (31) prüfen, ob je Zeile eine eigene Abweichung (`shell: true`) nötig ist; Ollama nur lesend aus `src/shared`, kein eigener Vertrag; feste Profile (`read-only`, Codex, `claude.background`, Ollama) zugeklappt, einstellbare offen; beim Bau (31) prüfen, ob `thread/start.sandbox` dem Profil folgen soll; die Modi je Weg als Feld der Abbildung in `src/shared/cli-calls/` und ein Name für `default` im Katalog. (Entscheidung des Nutzers, 2026-12-22.)
- **Q42 Profile, Shell-Variante getrennt:** eine Abweichung der Abbildung gilt je Zeile: die Zeile mit Shell (`shell: true`, etwa `approval` im Claude-Chat mit Bash) und die ohne werden getrennt eingestellt und zurückgesetzt. Gespeichert unter `paths.<weg>.profiles.<profil>+shell` neben `paths.<weg>.profiles.<profil>`; eine vorher gespeicherte Abweichung (ohne Teil `+shell`) gilt beim Lesen weiter für beide Zeilen. Der Vertrag nimmt bei `profile` und beim Zurücksetzen eines Werts ein optionales `shell`; der Teil „Aufruf“ zeigt die Zeile mit Shell mit eigenem Wert, Zustand und „Zurücksetzen“, die Folge einer Lockerung misst jede Zeile an ihrer eigenen Vorgabe. Das ändert Q41 („die Zeile mit Shell steht lesend“). (Entscheidung des Nutzers, 2026-12-22.)
- **Q43 Profile, Codex-Thread folgt dem Profil:** `thread/start` (und `thread/resume`) setzt Sandbox und Freigaben nach dem gewählten Profil statt fest `read-only`/`never`; die Prüfung der Rückmeldung (`bind` in `adapters/codex/runtime.ts`) erwartet die Werte dieses Profils. Das ändert die Empfehlung aus Q41. (Entscheidung des Nutzers, 2026-12-22.)
  - Nutzerentscheidung 2026-12-23: Abweichung angenommen. Beim ersten Turn eines leeren Codex-Threads gibt es keine Rückmeldung der Thread-Werte, die `bind` prüfen kann; die Durchsetzung belegt der opt-in-Test gegen den echten App Server (`MINIMAP_LOCAL_CODEX=1`, `tests/unit/main/adapters/codex/local-runtime.test.ts`), nicht jeder Lauf. Offen bleibt das Wiederöffnen oder Neuverbinden eines leeren Threads („no rollout found“, nicht gemessen; `research/codex-thread-profil.md`).
- **Q44 Dialogstart folgt dem Terminalprofil:** jeder Start aus „Neue Session“ nimmt den Teil der Berechtigung aus dem gewählten Profil mit den Abweichungen von `claude.terminal`, auch der erste Versuch über Pipes (`claude.background`), nicht nur der Rückfall im Terminal. Auf `claude.background` selbst bleibt die Abbildung fest (Q28): keine eigene Abweichung, die Werte kommen aus dem Terminalprofil (`profilesFrom`); die Vorschau in Einstellungen › Aufruf zeigt das als Wort („aus Terminal“). Die Prüfung der Antwort an Hintergrund-Sessions vergleicht weiter mit dem wirksamen Aufruf von `claude.turn` (Q28). Das ändert Q28 für den Dialog. (Entscheidung des Nutzers, 2026-12-22.)
- **Q45 Autopilot mit Profil:** der Autopilot startet mit einem Profil statt mit einem Wort der CLI (`StartInput.permissionMode` entfällt). Seine Einstellungen bieten die Profile seines Wegs `claude.autopilot` mit eigener Abbildung: `read-only` → `plan`, `approval` → `manual`, `workspace` → `auto`, Vorgabe `workspace`, damit der Aufruf ab Werk wie vorher `--permission-mode auto` trägt (blendet die Claude-Konfiguration `auto` aus, `acceptEdits`). `full` bietet der Weg nicht an: Der Autopilot startet ohne Klick, niemand bestätigt (Q11), und „Alles erlauben“ war für ihn nie wählbar (always-on-agents Q15); eine Abweichung auf `bypassPermissions` setzt er nicht. Gespeicherte Wörter werden beim Lesen Profile (`plan` → `read-only`, `manual` → `approval`, `auto` und `acceptEdits` → `workspace`, `dontAsk` → `read-only`; `docs/breaking-changes.md`). (Entscheidung des Nutzers, 2026-12-22.)
- **Q46 Migration des Autopiloten:** gespeichertes `acceptEdits` wird `workspace`, auf dem Weg `claude.autopilot` also `--permission-mode auto`, lockerer als vorher (Entscheidung des Nutzers, 2026-12-22); `dontAsk` wird `read-only` (`plan`), strenger. Beides steht in `docs/breaking-changes.md`.
- **Q47 Server und Werkzeuge des Chats fest:** `--strict-mcp-config` und die Zeilen `tools` jedes Profils auf `claude.chat` (und der Prüfung ohne Werkzeuge) sind Protokoll: Die Prüfung beim `init` des nativen Chats erwartet genau die Server und Werkzeuge des Aufrufs. Eine gespeicherte Abweichung davon fällt beim Lesen weg und steht als `cli-calls.invalid` im Protokoll; der Teil „Aufruf“ zeigt die Werte fest. Die Wege im Terminal bleiben einstellbar (Pro-Modus). (Entscheidung des Nutzers, 2026-12-22.)
- **Q48 Folgen als Wörter:** Die Folge einer Lockerung (`cliCalls.view.consequences`, `cliCalls.loosens` aus `profile-loosening.ts`) steht als kurzes Wort, keine Sätze: eine Wortgruppe je Folge, etwa „liest Hooks“, „mehr Werkzeuge“, „ohne Rückfrage“. (Entscheidung des Nutzers, 2026-12-22.)
- **Q49 Unbeaufsichtigte Wege im Pro-Modus:** Autopilot und `claude.background` nehmen Zusätze und Abweichungen des Modus wie die übrigen Wege: ein Zusatz wie `--dangerously-skip-permissions` oder ein lockererer Modus ist erlaubt, das Risiko trägt der Nutzer. Es bleibt nur die Sperre von Q45 gegen das Profil `full` und `bypassPermissions` als Vorgabe. Die Vorschau des Autopiloten zeigt den Modus wie der Start (`CallPath.unattended`: `bypassPermissions` wird `auto`). (Entscheidung des Nutzers, 2026-12-22.)

### Nutzerentscheidungen zu den Abweichungen (2026-12-23)

Nach der Übergabe zur Prüfung (PR #315, gemergt in `main`): wie die gebauten Abweichungen von Spec und Tickets gelten.

- Nutzerentscheidung 2026-12-23: **16 #1** angenommen: die Grenze von 50 Verweisen prüft das Schema von `nativeStart` (`nativeMessage.references`, `src/shared/sessions/native-provider.ts`), bevor der Prompt entsteht, nicht der Schutzsatz (P4).
- Nutzerentscheidung 2026-12-23: **18 #1/#2** in Folgeticket 43 verschoben: Rolle und Vorlage über Platzhalter des Katalogs, Verlauf als `PromptInput`, damit die Texte der Inbox im Katalog bearbeitbar werden; bis dahin hängt `src/shared/prompts/inbox.ts` sie hinter die Abschnittsnamen.
- Nutzerentscheidung 2026-12-23: **34 #1** in Folgeticket 44 verschoben: die Erwähnung `@pfad` der Variable `datei` baut der Resolver im Variablenverzeichnis, nicht der Renderer.
- Nutzerentscheidung 2026-12-23: **35 #2** angenommen: Prompttexte füllen ihre Platzhalter mit Absicht über `fillPlaceholders` (`replaceOnce`, nur ihre eigenen Namen), nicht über das Verzeichnis (`substitute`): eingesetzte Werte werden nicht noch einmal gelesen, so löst vom Nutzer getippter Text keine Ersetzung aus.
- Nutzerentscheidung 2026-12-23: **26** angenommen: keine Tafel, welche Regel des Schutzsatzes auf welchem Weg gilt; die Regeln stehen im Kodierer je Anbieter (`GuardRules`), die Doku verweist dorthin (`docs/howto/prompttext.md`, Schritt 7).
- Nutzerentscheidung 2026-12-23: **32** die Doku folgt dem Code: Profile sind Zeilen `ProfileEntry` am Weg (`CallPath.profiles`), die Folge einer Lockerung ist `profileLoosening` (`cliCalls.loosens`). Die Abschnitte „Katalog“ und „Abbildung im Aufrufkatalog“ dieser Spec sind darauf umgeschrieben.
- Nutzerentscheidung 2026-12-23: **13 #2, 17 #2, 19 #2** nach P5 und P6 umformuliert und abgehakt: ein zu langer Prompt wird mit `too-large` abgelehnt, nicht gekürzt (P6); Steuerzeichen im Nutzertext werden entfernt, nicht abgelehnt (P5).
- Nutzerentscheidung 2026-12-23: Tickets mit offenen Handprüfungen (etwa 07, 10, 11, 25, 31, 38, 40, 41) bleiben in der Prüfspalte (`stage: verify`), auch wenn nicht alle Kriterien abgehakt sind.

## Offene Fragen

Keine. Die kleineren Fragen sind nach dem Vorschlag entschieden (Q14), die übrigen in Q15–Q17:

- `respawnFlags` der Antwort an Hintergrund-Sessions: der Modus verglichen mit dem wirksamen Aufruf von `claude.turn` (Q14, Q28, umgesetzt in 29); die Isolation bleibt fest. Seit agent-inbox/62 anders, siehe Q28.
- Aufruf des Inbox-Programms: 06 sucht die Stelle; startet Minimap es nicht selbst, ist nur der Eintrag für Clients ein Weg im Katalog. Vorschlag gilt (Q14). Geklärt in 06: Minimap startet es nicht selbst; der Weg `minimap.inbox` ist der Eintrag für Clients (siehe Migration).
- Die Rolle `call` neben `protocol` und `policy` bleibt. Vorschlag gilt (Q14).
- Epic des Bereichs: `integrations` (wie `agent-providers` und `agenten-zugriff`). Vorschlag gilt (Q14).
- Probe `--help` von Codex: je Weg die Hilfe seines Unterbefehls (`codex app-server --help` für Chat und Kontingent, `codex --help` für das Terminal) (04). Vorschlag gilt (Q14).
- Zusatzvariablen „geheim“: optional `secret: true`, gekürzt in Vorschau und Protokoll, Wert in `cli-calls.json` wie die übrigen Nutzerdaten. Vorschlag gilt (Q14).
- Zusatzvariablen der Allowlist: nur neue Namen; ein Name, den Minimap selbst setzt, ergibt `flag-locked`. Vorschlag gilt (Q14).
- **Prompts:** der Schutzblock `block.untrusted` ist gesperrt wie Platzhalter. Vorschlag gilt (Q14).
- **Prompts:** mit App-Sprache `de` bekommt das Modell auch im Agenten-Turn und in der Inbox deutsche Anweisungen (folgt P2). Vorschlag gilt (Q14).
- **Prompts:** Abweichungen der Prompttexte gelten je Sprache. Vorschlag gilt (Q14).
- **Bausteine in eingebauten Vorlagen:** der rohe Text eingebauter Vorlagen zeigt `{{baustein:…}}` statt des Satzes (folgt P1); der gefüllte Text bleibt gleich. Vorschlag gilt (Q14).
- **Profile:** `read-only` ist nicht einstellbar; Modi von `--bg` und `agy -i` gehören ins Profilmodell; die Abbildung von Ollama steht im Katalog; die Bestätigung von `full` gilt auch im Dialog „Neue Session“ und beim Speichern eines Inbox-Profils (Q16).
- **Variablen:** in Zusatzargumenten und Zusatzvariablen nur Variablen ohne Ticketinhalt (Q17).

## Begriffe (Vorschlag für `GLOSSARY.md`, nicht eingetragen)

- **Aufruf** (_English_: call): Programm, Argumente, Umgebung und Eingabe, mit denen Minimap einen Prozess einer Agenten-CLI startet. Im Code `CallPlan`.
- **Aufrufweg** (_English_: launch path): ein Anlass, zu dem Minimap eine CLI startet, etwa der native Chat oder das Kontingent; Kennung `<anbieter>.<weg>`.
- **Aufrufkatalog**: die Liste der Aufrufwege und ihrer Einträge in `src/shared/cli-calls/`.
- **Protokollwert / Richtlinienwert / Wert je Aufruf**: ein Eintrag, ohne den Minimap bricht (fest); einer, der Verhalten bestimmt (einstellbar); einer, den Minimap je Aufruf setzt (Modell, Prompt).
- **Abweichung** (_English_: override): ein Richtlinienwert, den der Nutzer geändert oder entfernt hat; „Zurücksetzen“ nimmt sie weg.
- **Zusatzargumente / Zusatzvariablen**: freie Argumente bzw. Umgebungsvariablen je Aufrufweg.
- **Gewähltes Programm**: der Pfad, den der Nutzer statt der automatischen Suche gewählt hat.
- **Agenten-Turn**: der Weg `claude.turn` für Autopilot, Inbox und Antwort nur lesend.
- **Prompttext** (_English_: prompt text): ein fester Wortlaut im Katalog der Prompts, in de und en, überschreibbar. **Baustein**: ein Prompttext, den andere Texte und Vorlagen einbinden.
- **Schutzsatz**: die gemeinsamen Prüfungen und das Kürzen jedes Prompts.
- **Berechtigungsprofil** (_English_: permission profile): was ein Agent ohne Rückfrage darf (`read-only`, `approval`, `workspace`, `full`); seine **Abbildung** sind die Einträge im Aufrufkatalog, die es je Anbieter setzt.
- **Vorlagenvariable** (_English_: template variable): ein `{{name}}` in einer Vorlage oder einem Prompttext, das Minimap aus dem Kontext füllt; das **Variablenverzeichnis** nennt alle.

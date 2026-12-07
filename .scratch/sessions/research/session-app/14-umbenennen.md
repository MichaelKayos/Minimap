# Recherche: Wie die App eine Session umbenennt

Ticket: [14-umbenennen](../../issues/07-umbenennen.md)
Stand: 2026-11-28. Quellen: offizielle Doku unter code.claude.com (Sessions, Commands, Agent View, Agent SDK TypeScript und Sessions) und die Typen des npm-Pakets `@anthropic-ai/claude-agent-sdk` 0.3.332 (`sdk.d.ts`). Dazu lokal `claude --help` (CLI 2.1.326) und ein **nur lesender** Blick in `~/.claude` (nur Struktur, Feldnamen und Zählungen). Es wurde keine Session gestartet, umbenannt, fortgesetzt oder gestoppt. Alle Beispielwerte sind erfunden.

Legende: **[DOK]** = offiziell dokumentiert (Doku oder JSDoc im npm-Paket). **[LOKAL]** = nur lokal beobachtet, undokumentiert, kann sich mit jedem Release ändern. **Abgeleitet** = eigene Schlussfolgerung, nicht getestet.

## Kurzfassung

- **Das Agent SDK hat eine Umbenennen-Funktion:** `renameSession(sessionId, title, { dir })`. Sie hängt einen `custom-title`-Eintrag an das JSONL-Transkript an. Der letzte Eintrag gewinnt. `listSessions` / `getSessionInfo` zeigen ihn danach als `customTitle` und `summary`. **[DOK]**
- **Die CLI hat keinen Unterbefehl zum Umbenennen.** Es gibt `-n, --name` beim Start und `/rename [name]` in der laufenden Session. Dazu `Ctrl+R` im Session-Picker und in der Agent View. **[DOK]**
- **Gespeichert wird der Titel im Transkript selbst:** als Zeile `{"type":"custom-title","customTitle":…,"sessionId":…}`. **[DOK]** (JSDoc) / Feldnamen **[LOKAL]**
- **Eine laufende Session schreibt ihren Titel immer wieder neu ins Transkript.** Lokal beobachtet: bis zu 24 gleiche `custom-title`-Zeilen pro Datei, verteilt über die ganze Session. Ein Titel, den die App von außen anhängt, wird deshalb wahrscheinlich beim nächsten Mal überschrieben. **[LOKAL]**, Folgerung abgeleitet
- **Empfehlung je Ort:**
  - *App* (über `claude attach`): `/rename <name>` in die eigene PTY tippen. Dann schreibt nur der Session-Prozess selbst.
  - *Hintergrund* (nicht angehängt): kurz anhängen und `/rename` tippen, oder Umbenennen bis zum Ende sperren.
  - *Terminal* (fremd, laufend): Umbenennen sperren, mit Hinweis „im Terminal `/rename` tippen oder `/bg`“.
  - *nirgends* (beendet): `renameSession()` aus dem SDK. Kein zweiter Prozess.

## 1. Agent SDK

### `renameSession()` [DOK]

```ts
function renameSession(sessionId: string, title: string, options?: SessionMutationOptions): Promise<void>;
// SessionMutationOptions = { dir?: string; sessionStore?: SessionStore /* @alpha */ }
```

- JSDoc im npm-Paket: „Rename a session. Appends a custom-title entry to the session's JSONL file.“
- Doku: „Repeated calls are safe; the most recent title wins.“ Der Titel darf nach dem Trimmen nicht leer sein.
- `dir` ist der Projektordner. Ohne `dir` sucht das SDK in allen Projekten.
- Python: `rename_session()` mit gleicher Bedeutung.
- Weitere Mutationsfunktionen derselben Familie: `tagSession`, `archiveSession`, `unarchiveSession`, `deleteSession`, `forkSession`.
- **Keine Aussage in der Doku** dazu, was passiert, wenn die Session gerade läuft. Es gibt weder eine Warnung noch eine Sperre.

Beispiel (erfundene Werte):

```ts
import { renameSession } from "@anthropic-ai/claude-agent-sdk";
await renameSession("00000000-1111-2222-3333-444444444444", "Login-Fehler", { dir: "/Users/alice/code/demo" });
```

### Was `listSessions` danach liefert [DOK]

- `customTitle`: „The session's custom title when one is set, for example with `--name`, `/rename`, a hook's `sessionTitle` output, or `renameSession()`. Otherwise the AI-generated session title“.
- `summary`: Anzeigetitel. Reihenfolge laut Doku: custom title, letzter Prompt, automatische Zusammenfassung, erster Prompt.
- In der `SessionStore`-Doku heißt `customTitle` ein „last-wins field“: Jeder neue Eintrag überschreibt den alten.

### Andere Titel-Wege im SDK [DOK]

- `Options.title` bei `query()`: nur für **neue** Sessions. Beim Fortsetzen gilt der gespeicherte Titel. Die JSDoc verweist dafür auf `renameSession()`.
- Control-Request `rename_session` (`subtype`, `title`, `source: 'remote' | 'host'`, `session_id`): „Sets the user-facing title for the current session.“ Er geht nur an einen Prozess, den ein SDK-Host selbst über stdin/stdout steuert. Für eine Session in `claude attach` oder einem fremden Terminal ist er **nicht nutzbar** (abgeleitet).
- Hook-Ausgabe `sessionTitle` (`SessionStart`, `UserPromptSubmit`): Hooks sind für die App ausgeschlossen.

Quellen: https://code.claude.com/docs/en/agent-sdk/typescript.md (`renameSession`, `SDKSessionInfo`), https://code.claude.com/docs/en/agent-sdk/sessions.md, npm `@anthropic-ai/claude-agent-sdk` 0.3.332 `sdk.d.ts`

## 2. CLI

### Dokumentiert [DOK]

| Wann | Wie |
|---|---|
| Beim Start | `claude -n <name>` bzw. `--name`. Mit `--bg` ebenso: `claude --bg --name "<name>" "<prompt>"` |
| In der laufenden Session | `/rename <name>`. Ohne Namen erzeugt Claude Code einen aus dem Verlauf. Auch mit `-p` nutzbar |
| Session-Picker (`/resume`, `claude --resume`) | Zeile markieren, `Ctrl+R` |
| Agent View (`claude agents`) | Zeile markieren, `Ctrl+R`. Im Peek-Panel läuft `/rename` sofort, auch wenn die Session arbeitet |
| claude.ai / Claude-App | Remote-Control-Session umbenennen, Claude Code übernimmt den Namen (ab v2.1.221) |
| Desktop-App | eigener Umbenennen-Weg |

- Regeln für alle Wege: Steuer- und unsichtbare Zeichen werden zu Leerzeichen, maximal 200 Zeichen, leere Namen werden abgelehnt.
- Ein Name aus `/rename` oder `Ctrl+R` überlebt einen Neustart der Hintergrund-Session.
- `claude --resume <id> "<prompt>"` auf eine laufende Hintergrund-Session schickt den Prompt als nächsten Turn. **Aber:** „A prompt that starts with `/` or `!` isn't sent“. `/rename` lässt sich so also **nicht** von außen schicken.
- `claude agents --json` liefert `name`. Bei interaktiven Sessions ist das bis zum ersten Umbenennen ein Standardname wie `my-app-3f`. Dieser Standardname ist kein Titel im Transkript und kein Resume-Handle.

### Lokal geprüft [LOKAL]

- `claude --help` (2.1.326) listet die Unterbefehle `agents`, `attach`, `logs`, `stop`/`kill`, `respawn`, `rm`, `purge` und weitere. Einen Unterbefehl `rename` gibt es **nicht**.

Quellen: https://code.claude.com/docs/en/sessions.md („Name your sessions“, „Resume a running background session“), https://code.claude.com/docs/en/commands.md (`/rename`), https://code.claude.com/docs/en/agent-view.md

## 3. Wo der Titel gespeichert ist

- **[DOK]** Im JSONL-Transkript der Session (`~/.claude/projects/<projekt>/<session-id>.jsonl`), als angehängter `custom-title`-Eintrag. Das Format ist laut Doku intern.
- **[LOKAL]** Feldnamen der Zeile: `type` (`"custom-title"`), `customTitle`, `sessionId`. Daneben stehen `ai-title` (KI-Titel) und `agent-name`.
- **[LOKAL]** Eine laufende Session hängt ihren Titel **wiederholt** an. Beobachtet in 10 Desktop-Transkripten: je 6 bis 24 `custom-title`-Zeilen, immer mit demselben Wert, verteilt vom Anfang bis kurz vor das Dateiende. Direkt danach folgt meist eine `agent-name`-Zeile.
- **[LOKAL]** Desktop-Sessions haben zusätzlich `<session-id>/custom-title.json` mit `customTitle`, `by` (beobachtet: `host`) und `at`. Ob die Desktop-App einen Titel aus `renameSession()` übernimmt, ist nicht geprüft.
- **[LOKAL]** `~/.claude/sessions/<pid>.json` hat `name` und `nameSource` (beobachtet: `user`). Daraus liest vermutlich `claude agents --json`. Diese Datei ändert `renameSession()` nicht (abgeleitet).

## 4. Umbenennen je Ort

Grundregel aus [Recherche 01](01-lokale-session-daten.md) und [02](02-laufende-session-uebernehmen.md): Nie zwei Claude-Prozesse auf einem Transkript. Ob die Session läuft, sagt `claude agents --json`.

| Ort | Weg | Wer schreibt ins Transkript | Bewertung |
|---|---|---|---|
| **App** (eigenes Terminal mit `claude attach <id>`) | Die App schreibt `/rename <name>` plus Enter in die eigene PTY | nur der Session-Prozess | **Empfohlen.** Dokumentierter Weg. Prompt-Leiste, Agent View und Transkript bleiben gleich. Haken: Steht schon Text im Eingabefeld, wird er vermischt. Vorher prüfen, ob der Prompt leer ist (abgeleitet) |
| **Hintergrund** (läuft, nicht angehängt) | a) kurz unsichtbar `claude attach <id>` in einer PTY, `/rename <name>` tippen, mit `Ctrl+Z` lösen. b) Umbenennen bis zum Ende sperren | nur der Session-Prozess | a) geht nur mit dokumentierten Mitteln, ist aber umständlich und nicht getestet. `claude --resume <id> "/rename …"` geht **nicht** (Slash-Prompts werden nicht gesendet). `Ctrl+R` in der Agent View geht nur von Hand |
| **Terminal** (fremd, interaktiv, läuft) | Kein Weg von außen. Die App sperrt den Button und zeigt: „Im Terminal `/rename <name>` tippen“ oder „`/bg` tippen, dann in der App umbenennen“ | – | Ein Fremd-Prozess darf nicht angefasst werden. `renameSession()` wäre zwar ein zweiter Schreiber nur für eine Zeile, wird aber vermutlich überschrieben (siehe unten) |
| **nirgends** (beendet) | `renameSession(id, name, { dir: cwd })` | nur die App, kein Claude-Prozess | **Empfohlen.** Dokumentiert, kein Prozessstart. Danach `listSessions` neu lesen |

### Warum nicht `renameSession()` auf eine laufende Session (abgeleitet)

- Die Doku warnt vor zwei Schreibern auf einem Transkript. Ihr Beispiel sind zwei ganze Claude-Prozesse. Eine einzelne angehängte Titelzeile ist ein kleinerer Fall. Dafür gibt es aber keine Aussage.
- Der laufende Prozess kennt den neuen Titel nicht. Er hängt laut lokaler Beobachtung seinen alten Titel später wieder an. Da „last wins“ gilt, springt der Titel in `listSessions` dann zurück. **[LOKAL]**, nicht getestet.
- Prompt-Leiste, Terminal-Titel und der `name` in `claude agents --json` würden den neuen Titel nicht zeigen.
- Eine laufende Session ohne eigenen Titel (nur KI-Titel) hängt eventuell keine `custom-title`-Zeile neu an. Dann könnte der Titel halten. Das ist nicht geprüft.

### Alternative: Name beim Start setzen [DOK]

Startet die App selbst eine Session (`claude --bg …` oder im eigenen Terminal), kann sie den Namen gleich mitgeben: `claude --bg --name "<name>" "<prompt>"` bzw. `claude -n "<name>"`.

## Offene Punkte / Risiken

> Beim Bau teils geklärt: [Ticket 31](../../issues/20-umbenennen.md), Kommentare. Dort steht auch, was oben nur vermutet war.

- Nicht getestet: Ob ein von außen angehängter Titel bei einer laufenden Session wirklich überschrieben wird. Test in einem Wegwerf-Projekt: Session starten, `/rename A`, dann `renameSession(id, "B")`, ein paar Turns, dann `getSessionInfo` lesen.
- Nicht getestet: der Weg „kurz anhängen, `/rename` tippen, lösen“ für Hintergrund-Sessions. Insbesondere, ob `/rename` sofort läuft, wenn die Session arbeitet (für das Peek-Panel dokumentiert, für die angehängte TUI nicht ausdrücklich).
- Ob mehrere Terminals gleichzeitig an eine Hintergrund-Session attachen dürfen, ist nicht dokumentiert (siehe Recherche 02). Ist die Session schon in der App angehängt, nur dort tippen.
- Desktop-Sessions: eigene Datei `custom-title.json`. Ob die Desktop-App einen Titel aus `renameSession()` anzeigt, ist offen.
- Agent View ist Research Preview. Befehle und Verhalten können sich ändern.

## Quellen

- Sessions verwalten, Namen, Picker: https://code.claude.com/docs/en/sessions
- Commands (`/rename`): https://code.claude.com/docs/en/commands
- Agent View (`Ctrl+R`, `--name`, `name` in `--json`): https://code.claude.com/docs/en/agent-view
- Agent SDK TypeScript (`renameSession`, `SDKSessionInfo`): https://code.claude.com/docs/en/agent-sdk/typescript
- Agent SDK Sessions (`rename_session` / `renameSession`): https://code.claude.com/docs/en/agent-sdk/sessions
- npm-Paket `@anthropic-ai/claude-agent-sdk` 0.3.332, Datei `sdk.d.ts` (JSDoc zu `renameSession`, `SessionMutationOptions`, `Options.title`, `SDKControlRenameSessionRequest`): https://unpkg.com/@anthropic-ai/claude-agent-sdk/sdk.d.ts
- Lokale CLI-Hilfe: `claude --help` (v2.1.326)

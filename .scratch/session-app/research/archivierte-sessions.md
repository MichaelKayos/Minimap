# Recherche: Kann die App archivierte Sessions erkennen?

Stand: 2026-11-28. Geprüfte Versionen: `claude` 2.1.326 (`/opt/homebrew/bin`), Claude-Desktop-App 7.37095.0 mit eigener CLI 2.1.331, npm `@anthropic-ai/claude-agent-sdk` 0.3.332. Quellen: offizielle Doku unter code.claude.com, Typen und Code des SDK, Zeichenketten und Codestellen in den CLI-Binaries und in `app.asar` der Desktop-App, dazu ein **nur lesender** Blick in `~/.claude` und die Daten der Desktop-App (Struktur, Feldnamen, Zählungen). Ausgeführt wurden nur `--version`, `--help`, `claude agents --json [--all]` und `listSessions()`. Es wurde keine Session gestartet, archiviert, beendet, gelöscht oder geändert. Beispielwerte sind Platzhalter.

Legende: **[DOK]** = offiziell dokumentiert (Doku oder JSDoc im npm-Paket). **[LOKAL]** = nur lokal beobachtet (Daten oder installierter Code), undokumentiert, kann sich mit jedem Release ändern. **Abgeleitet** = eigene Schlussfolgerung. **Ungeprüft** = nicht belegt oder nicht getestet.

## Kurzfassung

**Ja, aber nicht vollständig über eine einzige Quelle.**

1. **SDK-Marke:** `listSessions()` liefert je Session `archived?: boolean`. Die App bekommt das Feld mit ihrem jetzigen Aufruf schon geliefert und wertet es nicht aus. **[DOK]** (nur JSDoc im Paket; in der Web-Referenz nicht gefunden). Dahinter liegt die Datei `~/.claude/projects/<projekt>/<session-id>/archived.json`. **[LOKAL]**
2. **Desktop-App:** Sie führt ihren eigenen Archiv-Zustand: `isArchived` in `~/Library/Application Support/Claude/claude-code-sessions/…/local_<uuid>.json`. Das Feld `cliSessionId` führt zur Session. **[LOKAL]**
3. **Die beiden stimmen nicht sicher überein.** Auf diesem Rechner sind 10 Sessions in der Desktop-App archiviert. `listSessions()` liefert bei **allen 19** Sessions kein `archived`, und es gibt **keine einzige** `archived.json`. **[LOKAL]** Wer nur das SDK fragt, übersieht hier also jede archivierte Session.
4. **claude.ai/code** archiviert Cloud-Sessions auf dem Server. Das ist keine lokale Angabe. **`claude agents`** kennt laut Hilfe und gelesener Doku kein Archivieren.

**Empfehlung (abgeleitet):** Eine Session gilt als archiviert, wenn `info.archived === true` **oder** ein Desktop-Datensatz mit passender `cliSessionId` `isArchived: true` hat. Der erste Teil ist stabil genug, der zweite ist ein undokumentiertes, macOS-spezifisches Format und gehört fehlertolerant gelesen.

## 1. Wo „archivieren“ vorkommt

| Ort der Bedienung | Archivieren? | Lokal erkennbar? | Davon zu unterscheiden |
|---|---|---|---|
| Agent SDK | `archiveSession` / `unarchiveSession` **[DOK]** | ja, `SDKSessionInfo.archived` | `deleteSession` (löscht) |
| Desktop-App, Code-Tab | „Archive“, auch automatisch nach Merge/Schließen eines PR **[DOK]** | ja, Datensatz der Desktop-App **[LOKAL]** | Löschen („deleting a session“ wird in der Doku nur erwähnt) |
| CLI `/resume`-Auswahl | im Code vorhanden (`Ctrl+E`), hinter einem Feature-Schalter **[LOKAL]** | ja, über die SDK-Marke | – |
| `claude agents` (Agent View) | nicht gefunden | – | Beenden (`claude stop`), aus der Liste löschen (`claude rm`) |
| VS-Code-Erweiterung | „Archive“, auch automatisch **[DOK]** | **ungeprüft** | früheres „Delete session“ (nur ausgeblendet) |
| claude.ai/code | „Archive“ **[DOK]** | nein (Server) | „Delete“ (endgültig) |

## 2. Agent SDK

### Was dokumentiert ist [DOK]

Aus der JSDoc in `node_modules/@anthropic-ai/claude-agent-sdk/sdk.d.ts`:

- `archiveSession(sessionId, { dir })`: Die Session bleibt auf der Festplatte, `listSessions` liefert sie weiter, mit `archived: true`. **Eine später in der Session gesendete Eingabe hebt das Archivieren auf.** Das Transkript wird nicht geändert, ein laufender Prozess nicht beendet. Die Marke liegt „in a file beside the local transcript“. Mit `sessionStore` wirft die Funktion einen Fehler.
- `unarchiveSession`: danach `archived: false`.
- `SDKSessionInfo.archived?: boolean`: „false if it was and has been unarchived, or a prompt was sent in it since. Absent if it never was, and with a sessionStore.“
- `ListSessionsOptions` hat **keinen** Filter für Archiviertes (`dir`, `limit`, `offset`, `includeWorktrees`, `includeProgrammatic`, `sessionStore`).

Also: `true` = archiviert. `false` und „fehlt“ heißen beide: nach dieser Marke nicht archiviert.

**Lücke in der Web-Doku:** In der [TypeScript-Referenz](https://code.claude.com/docs/en/agent-sdk/typescript) (in vier Abschnitten bis zum Ende abgefragt, über ein zusammenfassendes Abruf-Werkzeug) wurde weder `archiveSession` noch das Feld gefunden. [Agent SDK Sessions](https://code.claude.com/docs/en/agent-sdk/sessions) nennt es auch nicht. Von der [Python-Referenz](https://code.claude.com/docs/en/agent-sdk/python) wurde nur der erste Teil gelesen; dort ebenfalls nichts.

`package.json` verlangt `^0.3.332`. Ab welcher SDK-Version es das Feld gibt, wurde nicht geprüft.

### Wie die Marke gespeichert ist [LOKAL]

Aus `sdk.mjs` 0.3.332:

- Pfad: `join(dirname(<transkript>), <session-id>, "archived.json")`, also `~/.claude/projects/<projekt>/<session-id>/archived.json`.
- Inhalt (Platzhalter): `{"archived": true, "at": "<ISO-Zeitpunkt>", "by": "sdk"}`. Die Datei wird mit Rechten `0600` geschrieben. Gelesen werden höchstens 4096 Byte.
- Liegt das Transkript in mehreren Projektordnern, schreibt das SDK die Marke neben jede Kopie.
- **`archived: true` in der Datei reicht nicht.** Das SDK sucht im Anfang und Ende des Transkripts nach einer Eingabe mit späterem Zeitstempel als `at`. Gibt es eine, liefert es `false`. Die App sollte deshalb **das SDK-Feld nehmen und die Datei nicht selbst auswerten**.
- Beide CLI-Binaries (2.1.326 und 2.1.331) enthalten denselben Leser für `archived.json`. Die CLI schreibt `{archived: false, by: "cli"}`, wenn nach dem Archivieren eine Eingabe kommt (`unarchiveOnPrompt`).
- `by` sagt nicht zuverlässig, wer archiviert hat: Auch die Desktop-App schreibt `"sdk"` (siehe 3).

## 3. Desktop-App (Code-Tab)

### Dokumentiert [DOK]

Quelle: [Desktop](https://code.claude.com/docs/en/desktop)

- „Archive“ im Menü der Session. Sie wandert zu den archivierten Sessions. „Unarchive“ geht im Tab „Archived“.
- Optional: „Auto-archive after PR merge or close“. Laufende Sessions werden dabei nicht archiviert.
- Auch Claude kann auf Bitte Sessions archivieren (Abschnitt „Work across sessions“).
- Beim Archivieren kann der **Worktree** der Session entfernt werden, sofort oder etwa 30 Tage später, je nach Änderungen darin.
- „To end one session's Claude Code process, archive the session“ (im Zusammenhang mit SSH beschrieben).
- Desktop und CLI führen je eine eigene Session-Liste („Each keeps its own session list“). Wie sich das Archivieren zwischen beiden auswirkt, steht in den gelesenen Abschnitten nicht.

### Lokal beobachtet: die Datensätze [LOKAL]

Ordner: `~/Library/Application Support/Claude/claude-code-sessions/<uuid>/<uuid>/`

| Datei / Feld | Bedeutung |
|---|---|
| `local_<uuid>.json` | ein Datensatz je Desktop-Session |
| `sessionId` | ID der Desktop-Session (`local_…`), **nicht** die CLI-ID |
| `cliSessionId` | ID der Session, wie sie `listSessions` und `claude agents --json` nennen; auch der Name des Transkripts |
| `isArchived` | Boolean, der Archiv-Zustand |
| `archiveSetAtMs` | Zeitpunkt, hier nur bei den archivierten vorhanden |
| `archived-sessions.idx` | JSON `{"v": <Zahl>, "archived": ["local_<uuid>", …]}` |

Abgleich an echten Daten:

| Prüfung | Ergebnis |
|---|---|
| Datensätze | 18 |
| `isArchived: true` / `false` | 10 / 8 |
| `archiveSetAtMs` vorhanden | genau bei den 10 archivierten |
| in `archived-sessions.idx` | genau diese 10, keine andere |
| `cliSessionId` passt zu einem Transkript in `~/.claude/projects/` | 18 von 18 (19 Transkripte insgesamt) |
| archivierte, die `listSessions()` liefert | 10 von 10 |
| davon mit `archived` im SDK-Ergebnis | **0** (Feld fehlt bei allen 19) |
| `archived.json` unter `~/.claude` | 0 |
| Transkript-Zeilen mit Archiv-Feld oder Archiv-Typ | 0 |
| von `claude agents --json` gelistete (5, alle mit Desktop-Datensatz) | alle `isArchived: false` |

Dass die Zahlen und IDs so zusammenpassen, belegt Feld und Zuordnung. Es wurde aber nicht beobachtet, wie sich ein Datensatz beim Archivieren ändert (nichts verändert).

- Die Datensätze enthalten auch Titel und andere private Angaben. Die App sollte nur `cliSessionId`, `isArchived` und `archivedInTerminalAtMs` lesen.
- `archived-sessions.idx` behandelt der Code der Desktop-App als Hinweis zum schnelleren Laden (`archived-sessions hint`). Maßgeblich sind die Datensätze; die App sollte sich nicht auf die Indexdatei stützen (abgeleitet).

### Abgleich zwischen Desktop-App und SDK-Marke [LOKAL]

Codestellen in `/Applications/Claude.app/Contents/Resources/app.asar` (minifiziert, Deutung mit Vorbehalt):

- Die Desktop-App kann dieselbe `archived.json` schreiben (`{archived, at, by: "sdk"}`).
- Beim Archivieren ruft sie diesen Abgleich nur auf, wenn `archivePressed === true` ist (`Archived session …`, danach `cliArchiveFollower.syncMark`). Vor dem Setzen der Marke steht außerdem eine weitere Schalter-Bedingung.
- Umgekehrt liest sie Marken aus dem Terminal und merkt sie in einem **zweiten Feld** `archivedInTerminalAtMs`. Sie behandelt eine Session als archiviert, wenn `isArchived` gilt oder dieses Feld gesetzt ist und ein Feature-Schalter (Standardwert im Code: an) aktiv ist. In den 18 lokalen Datensätzen kommt das Feld nicht vor.
- Im Code gibt es außerdem `unarchivedCliSessionId` und `preClearCliSessionId`. Eine Desktop-Session kann also vermutlich mit der Zeit mehrere CLI-IDs haben (lokal kein Beispiel).

**Warum hier trotz 10 archivierter Sessions keine `archived.json` existiert, ist ungeklärt.** Möglich: Sie wurden nicht über den Knopf „Archive“ archiviert (alle 10 Zeitpunkte liegen in derselben Minute, was zu einer Sammelaktion passt), oder ein Schalter war aus. In den Logs unter `~/Library/Logs/Claude/main*.log` fanden sich keine Meldungen zum Setzen, Löschen oder Lesen der Marke (nur nach diesen Texten gezählt). Folge unabhängig von der Ursache: **Auf die SDK-Marke allein ist bei Desktop-Sessions kein Verlass.**

## 4. CLI

### `claude agents`, `claude stop`, `claude rm`

**[DOK]** [Agent View](https://code.claude.com/docs/en/agent-view) und `claude --help` / `claude agents --help` / `claude rm --help` / `claude stop --help` (2.1.326). In beiden Teilen der Seite wurde nichts zum Archivieren von Sessions gefunden. Es gibt:

| Aktion | Wirkung | Ist das Archivieren? |
|---|---|---|
| `claude stop <id>` / `kill`, einmal `Ctrl+X` | beendet die Session (`state: stopped`), Unterhaltung bleibt | nein, das ist **Beenden** |
| `claude rm <id>`, zweimal `Ctrl+X` | entfernt die Hintergrund-Session aus der Liste, gegebenenfalls mit ihrem Worktree. Das Transkript bleibt, `claude --resume` listet sie weiter | nein, das ist **Löschen aus der Liste** |
| `claude agents --json --all` | nimmt zusätzlich abgeschlossene Hintergrund-Sessions auf | nein |
| `claude purge [path]` | löscht Transkripte und weitere Daten eines Projekts | nein, endgültiges Löschen |

Die dokumentierten Felder von `--json` (`cwd`, `kind`, `startedAt`, `id`, `state`, `pid`, `status`, `waitingFor`, `sessionId`, `name`) enthalten keine Archiv-Angabe.

**[LOKAL]** `claude agents --json` und `--json --all` lieferten je 5 interaktive Sessions mit den Feldern `cwd`, `kind`, `name`, `pid`, `sessionId`, `startedAt`, `status`. Hintergrund-Sessions gab es keine, `--all` ließ sich also nicht vergleichen. `claude rm` hinterlässt nach der Doku keine Archiv-Marke; eine so entfernte Session ist für die App nicht „archiviert“ (abgeleitet, nicht getestet).

### `/resume`-Auswahl [LOKAL]

Im Binary 2.1.326:

- `Ctrl+E` „archive“ / „unarchive“, `Ctrl+S` „show archived“ / „hide archived“, Zusatz `· archived` an der Zeile, Hinweis „Archived sessions are hidden.“
- Geschrieben wird `archived.json` mit `by: "cli"`.
- Die Möglichkeit zu archivieren (`canArchive`) hängt an dem Feature-Schalter `tengu_tender_wren`. Ob er für dieses Konto an ist, wurde nicht geprüft.
- Die Doku-Seite [Sessions](https://code.claude.com/docs/en/sessions) nennt weder die Tasten noch das Archivieren.

## 5. VS-Code-Erweiterung

**[DOK]** [VS Code](https://code.claude.com/docs/en/vs-code):

- „Archive“ verschiebt eine Session in die Gruppe „Archived sessions“, „Unarchive session“ holt sie zurück.
- Automatisches Archivieren: standardmäßig nach 14 Tagen ohne Aktivität, außer die Session ist offen, ungelesen oder in einer Gruppe (ab 2.1.265, abschaltbar).
- Vor 2.1.257 hieß die Aktion „Delete session“ und blendete nur aus. Solche Sessions erscheinen nach dem Update unter „Archived sessions“.

**Ungeprüft:** wo die Erweiterung den Zustand speichert. Die Seite nennt keinen Speicherort (die letzten rund 8000 Zeichen wurden nicht gelesen). Eine Claude-Erweiterung wurde unter `~/.vscode/extensions` nicht gefunden, daher gab es nichts zu untersuchen. Offen ist, ob sie `archived.json` nutzt. Gerade das automatische Archivieren könnte auch nur berechnet sein, ohne Marke auf der Festplatte.

## 6. claude.ai/code

**[DOK]** [Claude Code in der Cloud](https://code.claude.com/docs/en/claude-code-on-the-web): „Archive“ nimmt eine Cloud-Session aus der Seitenleiste, zurück geht es im Tab „Archived“. „Delete“ entfernt sie endgültig. Cloud-Sessions sind in Minimap nicht vorgesehen (Spec, Abschnitt 12).

Bei **Remote Control** hat eine lokale Session zusätzlich einen Eintrag auf dem Server:

- Claude Code archiviert diesen Eintrag in mehreren Fällen selbst, etwa wenn Remote Control endet. Das sagt nichts darüber, ob die lokale Session archiviert ist. ([Remote Control](https://code.claude.com/docs/en/remote-control))
- Archiviert man in der Desktop-App, wird die Remote-Control-Kopie mit archiviert. ([Desktop](https://code.claude.com/docs/en/desktop))
- **Ungeprüft:** ob Archivieren auf claude.ai die lokale Session markiert. In den gelesenen Texten steht davon nichts.

## 7. Was das für Minimap heißt (abgeleitet)

Archivieren ist nach Spec Abschnitt 12 nicht Teil von v1. Das **Erkennen** ändert daran nichts. Archiviert ist weder ein Status noch ein Ort (GLOSSARY.md), sondern eine zusätzliche Angabe zur Session.

1. **SDK-Feld durchreichen.** `src/main/sessions/session-list.ts` bekommt `info.archived` schon.
2. **Desktop-Datensätze lesen.** Alle `claude-code-sessions/*/*/local_*.json`, nur die drei Felder aus Abschnitt 3. Archiviert, wenn `isArchived === true` oder `archivedInTerminalAtMs` vorhanden ist. Der Pfad ist macOS-spezifisch und gehört in den Baustein „Plattform“. Fehlt der Ordner oder ein Feld, gilt die Session als nicht archiviert.
3. **Widersprüche.** Liefert das SDK `false` (dort wieder hervorgeholt) und der Desktop-Datensatz `true`, entscheidet keine der beiden Quellen sicher. Das SDK gibt den Zeitpunkt der Marke nicht heraus. Ein Vorschlag ist, dann dem Desktop-Datensatz nur für Desktop-Aktionen zu trauen; das braucht eine Produktentscheidung.
4. **Live-Aktualisierung.** Der jetzige Beobachter in `src/main/sessions/transcripts.ts` sieht nur `projects/<projekt>/*.jsonl`. Änderungen an `archived.json` (eine Ebene tiefer) und an den Desktop-Datensätzen lösen deshalb für sich allein **keine** neue Liste aus. `archiveSession` ändert das Transkript nicht. Die App müsste diese Dateien zusätzlich beobachten oder regelmäßig neu lesen. (Stand des Codes am 2026-11-28; an `src/main/sessions/` wurde während der Recherche parallel gearbeitet.)
5. **Laufende Sessions.** `archiveSession` beendet keinen Prozess **[DOK]**. Eine archivierte Session kann also in `claude agents --json` stehen. Nicht „archiviert“ mit *beendet* gleichsetzen.

## Offene Punkte (ungeprüft)

Alle Tests nur in einem Wegwerf-Projekt:

- In der Desktop-App eine Session über den Knopf „Archive“ archivieren: Entsteht `archived.json`? Meldet `listSessions` dann `archived: true`? Danach „Unarchive“ prüfen.
- Dasselbe für automatisches Archivieren, Archivieren durch Claude und Sammelaktionen.
- VS-Code-Erweiterung installieren, archivieren (von Hand und automatisch) und prüfen, was sich auf der Festplatte ändert.
- `archiveSession()` aus dem SDK: Übernimmt die Desktop-App die Marke in ihre Liste?
- Ist `/resume` mit `Ctrl+E` auf diesem Konto freigeschaltet?
- Verhält sich eine nach `claude rm` entfernte Session wirklich ohne Marke?
- Wirkt Archivieren auf claude.ai auf eine lokale Remote-Control-Session?
- Windows: Speicherort der Desktop-Datensätze.

## Quellen

- Desktop-App: https://code.claude.com/docs/en/desktop
- Agent View: https://code.claude.com/docs/en/agent-view
- Sessions: https://code.claude.com/docs/en/sessions
- VS Code: https://code.claude.com/docs/en/vs-code
- Cloud-Sessions: https://code.claude.com/docs/en/claude-code-on-the-web
- Remote Control: https://code.claude.com/docs/en/remote-control
- Ordner `.claude` (Aufräumen, `claude purge`; `archived.json` kommt dort nicht vor): https://code.claude.com/docs/en/claude-directory
- Agent SDK: https://code.claude.com/docs/en/agent-sdk/typescript , https://code.claude.com/docs/en/agent-sdk/sessions , https://code.claude.com/docs/en/agent-sdk/python
- Changelog (https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md): nur die ersten rund 300 000 von 1,4 Mio. Zeichen abgefragt. Dort keine Zeile zur Einführung des lokalen Archivierens gefunden.
- `node_modules/@anthropic-ai/claude-agent-sdk/sdk.d.ts` (JSDoc) und `sdk.mjs` (Verhalten)
- `/opt/homebrew/Caskroom/claude-code/2.1.326/claude` und die CLI 2.1.331 unter `~/Library/Application Support/Claude/claude-code/` (Zeichenketten)
- `/Applications/Claude.app/Contents/Resources/app.asar` (Codestellen)
- Lokale Daten: `~/.claude/projects/`, `~/Library/Application Support/Claude/claude-code-sessions/`

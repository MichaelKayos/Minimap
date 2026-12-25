# Einordnung des Fenstervertrags: Terminal und Shell

Stand: Worktree `feature-zielarchitektur-umbau-tickets`, Commit `eb2136528`. Plan: A2, A4, A8, E76, E92, E100; `src/shared/contract/define.ts` hält fest, dass `terminal.*` und `shell.*` immer `window` bleiben (Q5).

**Welche Verträge:** `terminal` und `shell`. Die Zahlen stimmen mit dem Plan überein (7 Anfragen, 10 Nachrichten, 6 Ereignisse).

**Wie gelesen:** Jeder Eintrag in Vertrag und Route (`routes/terminal.ts`, `routes/shell.ts`), dazu `routes/start-direct.ts` und `routes/terminal-focus.ts` ganz, `src/main/terminal/terminal-control.ts` und `src/main/adapters/node-pty/win32/pty.ts` an den genannten Stellen. Kein Eintrag ist nur nach dem Namen eingeordnet.

## Empfehlung zu den drei unklaren Einträgen

**R1 · `terminal.close` bleibt fensterprivat.**

- Beleg: `src/main/ipc/routes/terminal.ts`, Handler `close`: `terminals.close({ terminalId, connection }, sender)`. Der Eintrag nennt das Terminal über `terminalId` und `connection`; beide kennt nur das Fenster, das es geöffnet hat, und der Absender geht als Besitzer mit (`terminal-control.ts`).
- Wirkung laut Vertrag (`terminal.ts`, Kommentar an `close`): Bei einer Session endet nur ihr `claude attach`, die Session läuft weiter. Eine Shell endet mit allem, was in ihr läuft. Ein Start bricht ab.
- Folge: Der Eintrag ist nicht `sessions.end`. Was daran fachlich ist, liegt an anderer Stelle: eine Session beenden über `sessions.end` (heute `sessions.stop`, `native.close`), einen Start abbrechen über den Abbruch von `sessions.start` (heute `newSession.cancel`). Ob `sessions.end` auch eine Shell beenden darf, entscheidet das Ticket zum Register; dieser Eintrag braucht es nicht.

**R2 · `terminal.reconnect` bleibt fensterprivat und wird keine Operation.**

- Beleg: `src/main/ipc/routes/terminal.ts`, Handler `reconnect`: `dependencies.pty.reconnect?.()`, ohne Absender und ohne Umgebung. `src/main/adapters/node-pty/win32/pty.ts`, `reconnect()`: `if (stopping || !restarts.blocked) return; restarts.reset(); warmUp()`. Der Port nennt es „nur mit Helfer“ (`src/main/ports/pty.ts`), also nur unter Windows.
- Der Eintrag hebt die Neustartsperre des PTY-Helfers auf, für den ganzen Prozess. Er startet und beendet keine Session. Gerufen wird er von „Neu verbinden“ im Fenster (`stores/shells.ts`, `stores/terminals.ts`, `stores/new-session-follow-ups.ts`), wenn ein Terminal mit `restartBlocked` endete.
- Folge: Wartung des Unterbaus für die Byte-Ströme des Fensters. Braucht der Kern ohne Fenster dasselbe (ein `sessions.start` trifft auf die Sperre), gehört es als Host-Dienst zum PTY-Backend (A10) oder in den Zustand von `core.status`, nicht in den Katalog. Das ist eine Nebenfrage für das Ticket zum Session-Kern.

**R3 · `shell.startAgent` wird geteilt: Der fachliche Teil ist `sessions.start`, der Eintrag selbst bleibt beim Fenster.**

- Beleg, alles in `src/main/ipc/routes/start-direct.ts`, Funktion `startDirect`:
  - Die Umgebung kommt vom Fenster (`registry.environmentOf(page)`), sonst `no-environment`.
  - Nur Anbieter mit direktem Start: `terminal?.strategy !== 'direct' || terminal.sessions` führt zu `unavailable`.
  - Die Richtlinie des Ordners entscheidet: `direct.policy.allows(root, { instanceId, kind: 'terminal' }, cwd)`.
  - Der Prompt ist ein Argument des Starts: `terminal.launch(cwd, {}, input.prompt)`. Das ist die Form aus E100 (Start mit dem ersten Prompt).
  - Die Route vergibt eine neue Session-Kennung und reserviert den Schreiber im einen Besitz-Register: `direct.ownership.reserve(id)`, dazu `claimWriter` am Ordner.
  - Die PTY gehört der Seite: `parts.terminals.openShell(page, 'agent-' + id, { cols: 100, rows: 30 }, …)`.
- Fachlich (Richtlinie, Reservierung, Start mit Prompt) ist das `sessions.start` einer Terminal-Session und gilt nach E100 für jede Art von Aufrufer mit `control`. Fensterprivat ist, dass die PTY an der Seite hängt und als Shell-Tab erscheint.
- Folge: Die Operation `sessions.start` übernimmt den fachlichen Teil; damit sie ohne Fenster geht, muss der Kern die PTY halten (`holder: 'core'`), denn heute enden direkte PTYs mit dem Fenster. Der Vertragseintrag bleibt `window`; das Fenster ruft die Operation und hängt sich danach an.

## Zahlen

17 aufrufbare Einträge (7 Anfragen, 10 Nachrichten); dazu 6 Ereignisse, die hier nur als Antwortform vorkommen. Die Zahlen sind aus den Tabellenzeilen gerechnet; ein Skript hat die Kennungen und die Art gegen die Vertragsdateien geprüft.

| Einordnung | Einträge |
| --- | --- |
| `fensterprivat` | 16 |
| `teilen` | 1 |
| **Summe** | **17** |

Je Vertragsdatei:

- `terminal` (`src/shared/contract/terminal.ts`): 10 Einträge (10 fensterprivat)
- `shell` (`src/shared/contract/shell.ts`): 7 Einträge (6 fensterprivat, 1 teilen)

## Offene Einträge und Fragen

Kein Eintrag ist `offen`. Die drei im Plan unklaren Einträge sind oben mit Empfehlung eingeordnet: `terminal.close` und `terminal.reconnect` als fensterprivat, `shell.startAgent` als `teilen`. Der Nutzer bestätigt die drei.

Zwei Nebenfragen für das Ticket zum Session-Kern, nicht für diesen Bereich:

- **T1:** Führt das Register Shells als `kind: shell`, wer darf sie beenden und umbenennen? **Empfehlung:** lesen ab `see` über `sessions.list`; beenden und umbenennen nur das Fenster, dem die Shell gehört, solange `shellId` eine Nummer des Fensters ist.
- **T2:** Wer hebt ohne Fenster die Neustartsperre des PTY-Helfers auf (R2)? **Empfehlung:** ein Host-Dienst des PTY-Backends, sichtbar in `core.status`.

## Hinweise

- **H1 · `reads: true` sagt hier nichts über die Einordnung:** `terminal.write`, `terminal.close`, `shell.open` und `shell.forget` tragen die Marke, weil sie nur das Terminal der Fläche bedienen. `terminal.reconnect`, `terminal.detach`, `shell.rename`, `shell.startAgent` und `terminal.showElsewhere` tragen sie nicht.
- **H2 · Kein Weg für Agenten in ein laufendes Terminal:** Keiner der 17 Einträge wird eine Operation, die in ein Terminal schreibt. Das Gerät mit `control` (Remote Control) schreibt heute an diesem Vertrag vorbei über `connection.write`; das gehört zum Bereich Remote Control.

## Vorschlag für den Schnitt in Tickets

Der Bereich ergibt keine lesende und keine schreibende Operation. Es genügt ein Ticket für den Nutzer: „Einordnung von Terminal und Shell bestätigen“, mit R1 bis R3. Der fachliche Teil von `shell.startAgent` steht im Ticket SS1 des Bereichs Sessions (`b-sessions.md`) bei `sessions.start`.

## Tabelle

Abkürzungen in der Tabelle:

- **Art:** A = Anfrage, N = Nachricht.
- **U:F:** Der Eintrag nimmt die Umgebung vom rufenden Fenster (`registry.environmentOf`). Als Operation braucht er sie als Argument oder aus der Bindung des Aufrufers. **U:–:** Er braucht keine Umgebung.
- **G:** ob die Antwort Geheimnisse tragen kann. `nein`; `Inhalt` (Text aus Transkript, Diff, Stand oder Ausgabe, der Eingefügtes enthalten kann, aber keine Schlüssel von Minimap); sonst ausgeschrieben.
- **Stufe `owner`:** nur das Fenster (A23). **`–`:** keine Operation.
- **Einordnung `teilen`:** Der Eintrag bündelt Teile verschiedener Einordnung; die Teile stehen in der Bemerkung.
- **Antwortform „Ergebnis (danach `…`)“:** Die Antwort kommt als Ergebnis; das genannte Ereignis ist nur das Signal an Beobachter, neu zu lesen. **„Strom (Ende von `…`)“:** Der Eintrag bestellt einen Strom ab.
- **Ticket:** die Gruppe aus dem Abschnitt „Vorschlag für den Schnitt in Tickets“.

### `terminal` (10)

| Kennung | Art | Zweck | Einordnung | Stufe | Antwortform | Bemerkung | Ticket |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `terminal.reconnect` | N | Hebt die Neustartsperre des PTY-Helfers auf | `fensterprivat` | – | – | U:– (kein Absender, wirkt auf den ganzen Prozess) · G:nein · Im Plan unklar; Empfehlung R2 oben. | – |
| `terminal.showElsewhere` | A | Prüft, ob ein anderes Fenster die Session zeigt | `fensterprivat` | – | Ergebnis | U:F · G:nein · Fokus von Fenstern; gibt eine einmalige Freigabe (`permit`) für `focusElsewhere`. | – |
| `terminal.focusElsewhere` | A | Holt das andere Fenster mit der Session nach vorn | `fensterprivat` | – | Ergebnis (dort `terminal.show`) | U:F · G:nein · Fokus. | – |
| `terminal.attach` | A | Hängt das Fenster an eine Session an | `fensterprivat` | – | Ergebnis + Strom (`terminal.opened`, `terminal.data`, `terminal.exit`) | U:F · G:Bildschirm · Byte-Strom; laut Plan nur das Fenster (`attach`, E76). Startet `claude attach` in einer PTY des Fensters. | – |
| `terminal.write` | N | Eingabe in ein Terminal | `fensterprivat` | – | – | G:Eingabe · Byte-Strom; E92: nur Fenster und Gerät mit `control`. Ein fremdes Fenster schreibt nichts (`terminal-control.ts`). | – |
| `terminal.resize` | N | Ändert die Größe eines Terminals | `fensterprivat` | – | – | Byte-Strom (Größe). | – |
| `terminal.ack` | N | Meldet verarbeitete Zeichen für die Flusskontrolle | `fensterprivat` | – | – | Byte-Strom. | – |
| `terminal.close` | N | Das Fenster schließt sein Terminal | `fensterprivat` | – | – (Ende als `terminal.exit`) | G:nein · Im Plan unklar; Empfehlung R1 oben. | – |
| `terminal.detach` | N | Das Fenster baut die Verbindung zu einer Session ab | `fensterprivat` | – | – | G:nein · Die Session läuft weiter. Der Vertrag markiert den Eintrag nicht mit `reads: true`, er ändert aber nur die Verbindung des Fensters. | – |
| `terminal.sendScreen` | N | Antwort des Fensters auf die Frage nach dem Bildschirm | `fensterprivat` | – | – | G:Bildschirm · Der Hauptprozess fragt (`terminal.read-screen`), das Fenster antwortet; den Bildschirm liefert nur ein Fenster (E100). | – |

### `shell` (7)

| Kennung | Art | Zweck | Einordnung | Stufe | Antwortform | Bemerkung | Ticket |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `shell.startAgent` | A | Startet die CLI eines Agenten mit erstem Prompt im Fenster | `teilen` | control (Teil Start) | Ergebnis | U:F · G:Inhalt (Prompt) · Im Plan unklar; Empfehlung R3 oben. Fachlicher Teil → `sessions.start`. | – |
| `shell.open` | A | Startet die System-Shell im Fenster oder verbindet sie wieder | `fensterprivat` | – | Ergebnis + Strom (`terminal.opened`, `terminal.data`, `terminal.exit`) | U:F · G:Bildschirm · Die Nummer `shellId` vergibt das Fenster; die Shell endet mit dem Bereich des Fensters. | – |
| `shell.kept` | A | Shells, die das Neuladen des Fensters überstanden | `fensterprivat` | – | Ergebnis | G:nein · Zustand des Fensters. Führt das Register Shells als `kind: shell`, liefert `sessions.list` sie; dieser Eintrag bleibt für das Neuladen. | – |
| `shell.numbered` | N | Merkt die Nummer gleicher Titel einer Shell | `fensterprivat` | – | – | Zustand der Tabs. | – |
| `shell.rename` | N | Merkt den Namen einer Shell über das Neuladen | `fensterprivat` | – | – | Zustand der Tabs. Der Vertrag markiert den Eintrag nicht mit `reads: true`. | – |
| `shell.forget` | N | Das Fenster braucht die Shell nicht mehr | `fensterprivat` | – | – | Bricht ein ausstehendes Öffnen ab oder beendet die Shell des Fensters (`terminals.close` mit `kind: shell`). | – |
| `shell.program` | A | Läuft in der Shell gerade ein Programm | `fensterprivat` | – | Ergebnis | G:nein (höchstens die Befehlszeile des Programms) · Nur Shells des rufenden Fensters, nur beim Schließen gefragt. | – |

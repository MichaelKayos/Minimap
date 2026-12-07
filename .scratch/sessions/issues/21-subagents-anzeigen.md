# 21: Subagents anzeigen

**Früher:** `session-app/32`

**What to build:** Kachel und Vollbild zeigen die **Subagents** einer Session mit Name und Subagent-Status *läuft*, *fertig* oder *unbekannt*. [Spezifikation](../specs/session-app.md) Abschnitt 3.2, 5.3 und 5.4.

**Blocked by:** 11 (Status und Ort live)

**Status:** resolved

- [x] Subagents kommen aus `agent-*.meta.json`, beobachtet mit chokidar; das Lesen gehört zum JSONL-Leser, mit Vitest-Tests
- [x] Status: `"finished": true` → *fertig* (grau); fehlt das Feld → *läuft* (blau); Eltern-Session weg und Feld fehlt → *unbekannt* (kursiv, ohne Farbe)
- [x] Gegenprobe per `<task-notification>` mit `<status>` im Eltern-Transkript
- [x] Name: `name`, wenn vergeben, sonst `agentType` · `description`
- [x] Kachel: eingerückte Liste, sonst „keine Subagents“; Vollbild: eine Zeile unter der Kopfzeile; Zahl in der Kopfzeile stimmt
- [x] Abschnitt 11 ausprobiert und im Ticket notiert: Feld `finished` bei Vordergrund-, fehlgeschlagenen, gestoppten und fortgesetzten Subagents

## Comments

### 2026-11-30: gebaut

**Versuche zu Abschnitt 11** (`claude` 2.1.326, Haiku, nur eigene Wegwerf-Sessions in einem Testordner, danach samt Transkripten entfernt). „fehlt“ heißt: kein Feld `finished` in `meta.json`.

| Fall | während | danach | im Eltern-Transkript |
|---|---|---|---|
| Hintergrund | fehlt | `finished: true` | Meldung `completed` |
| Vordergrund (`claude -p`, `requestShape: foreground`) | fehlt | `finished: true` | Ergebnis `status: completed` mit `agentId`, keine Meldung gesehen |
| Fehlgeschlagen im Hintergrund (Agent-Typ mit unbekanntem Model) | | **`finished: true`** | Meldung `failed` |
| Fehlgeschlagen im Vordergrund (ebenso, `claude -p`) | fehlt | **`finished: true`** | Fehlertext ohne `agentId` |
| Gestoppt von der Session (`TaskStop`) | fehlt | **fehlt dauerhaft** | Meldung `killed` (nicht `stopped`) |
| Gestoppt vom Nutzer (Agent-Liste, `x`) | fehlt | **fehlt**, dafür `stoppedByUser: true` | Meldung `killed` |
| Fortgesetzt (`SendMessage`), erst nach `TaskStop`, dann nach Ende | **`finished` verschwindet wieder** | `finished: true` | Ergebnis mit `resumedAgentId`, danach Meldung `completed` |
| Nach Stopp durch den Nutzer fortsetzen (`SendMessage`) | claude lehnt ab („was stopped and was not resumed“) | `stoppedByUser: true` bleibt | |
| Eltern-Session gestoppt (`claude stop`), später geweckt | fehlt | `finished: true` | beim Wecken startet claude den Subagent selbst neu: Meldung **ohne** `<status>`, später `completed` |
| `/bg` bei laufendem Subagent | fehlt | fehlt dauerhaft | claude fragt nach und stoppt ihn. Nur das **neue** Transkript meldet `failed` |

- Interaktiv und in `claude --bg` lief auch ein Aufruf mit `run_in_background: false` im Hintergrund. Echten Vordergrund gab es nur mit `claude -p`.
- `name` steht in `meta.json`, wenn Claude ihn beim Aufruf vergibt.
- **`/bg`:** Alle Subagent-Dateien bleiben im Ordner der alten ID, die neue ID bekommt keinen. Die neue Session kann die alten nicht fortsetzen („No transcript found“). Ihr Transkript kopiert alte Start-Zeilen mit altem Zeitpunkt, darum zählt in der Gegenprobe der Zeitpunkt. Die Zahl zählt die früheren IDs mit (Hinweis aus Ticket 29).
- `claude` ersetzt `meta.json` beim Schreiben. Für die Reihenfolge zählt darum das Alter von `agent-*.jsonl`.

**Beim Bau entschieden**

- Fehlgeschlagen und gestoppt zeigt die App als *fertig*: Es gibt nur drei Wörter, `claude` selbst setzt nach einem Fehler `finished: true`, und *läuft* wäre bei einem gestoppten falsch.
- Das Ende aus der Gegenprobe gilt vor *unbekannt*. Ist der Ort der Session unbekannt, steht *unbekannt*.
- Die App liest ein Eltern-Transkript dafür nur, wenn eine `meta.json` kein Ende nennt, und dann nur, was seit dem letzten Mal dazukam. Gemessen: 37 Transkripte, zusammen 77 MB, auf einmal in 99 ms; ein erneuter Aufruf ohne Neues 0,1 ms.

**Ungeprüft**

- Der Nutzer schreibt einem Subagent in dessen Ansicht direkt (der Versuch landete bei der Haupt-Session). Fällt `finished` dann weg, ohne dass das Eltern-Transkript den Neustart nennt, bliebe nach einem gestoppten oder früher gemeldeten Ende *fertig* stehen, bis er erneut endet. Ebenso, falls `stoppedByUser` dabei stehen bliebe.
- Abbruch eines Vordergrund-Subagents mit Esc.
- Verschachtelte Subagents (`spawnDepth` über 1): Ihre Meldungen stehen womöglich nicht im Transkript der Session. Ein so gestoppter bliebe *läuft*.
- Eine Eltern-Session, die abstürzt und ohne Neustart ihrer Subagents weiterläuft: Sie blieben *läuft*.
- Desktop-App, VS Code, Windows. Das Format kann sich mit jedem Release ändern.
- Anzeige mit echtem `claude` in der App. Geprüft sind der Leser an den echten Dateien der Versuche und die Oberfläche Ende zu Ende mit nachgestellten Dateien.

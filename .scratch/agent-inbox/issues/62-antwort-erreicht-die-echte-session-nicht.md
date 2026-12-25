---
stage: verify
---

# 62: Eine beantwortete Frage des Autopiloten erreicht die echte Session nicht

**What to build:** Der Koordinator erkennt am echten Claude, dass ein Zug mit einer Frage endete und dass ein Stopp gewirkt hat. Dann hält er die Session an und setzt sie mit der Antwort fort.

**Type:** bug

**Status:** ready-for-agent

## Was passiert

Gefunden mit Claude Code 2.1.355 ([13](13-orchestrator-fragen.md)):

1. Endet ein Zug mit einer Frage, listet Claude die Session oft als `idle` mit `blocked`. Minimap hielt das für Arbeit und wartete ohne Ende.
2. Eine fertige Session (`done`) bleibt nach `claude stop` bei `done`. Minimap verlangte `stopped` und bestätigte den Stopp nie.

Die Ersatz-CLI der Tests meldete immer `stopped`.

## Abnahmekriterien

- [x] Eine Session mit `idle` und `blocked` wird nach 5 Sekunden angehalten und mit der Antwort fortgesetzt; eine mit `waiting` oder `busy` nie.
  - Beleg: test · autopilot-attached.test.ts, listed-activity.test.ts · b5f421c41
- [x] Als gestoppt gilt `stopped`, und `done` nur ohne `pid` und `status`, in der Liste und im Datensatz des Jobs.
  - Beleg: test · autopilot-attached.test.ts, background-turns.platform.test.ts · b5f421c41
- [x] Beide Ersatz-CLIs halten so an wie das echte Claude, und die Tests des Koordinators laufen über beide Formen.
  - Beleg: test · stopped-shapes.platform.test.ts, autopilot-attached.test.ts · b5f421c41
- [x] Der Dialog des Autopiloten zeigt bei einer solchen Session weiter „wartet auf Entscheidung“.
  - Beleg: test · deciding.test.ts · b5f421c41
- [x] Die Session geht mit ihren eigenen gespeicherten Optionen weiter, in jeder Form, mit der Minimap startet; Minimap verlangt und ergänzt keine und setzt „Alles erlauben“ nie ohne Nutzer fort.
- [x] Lässt sie sich so nicht fortsetzen, hält Minimap sie nicht an, trennt kein Terminal und nennt den Grund am Lauf.
- [x] Die Frist beginnt nach der Prüfung. Ein Aufruf darüber läuft weiter, und der Verlauf der Session entscheidet, ob die Nachricht ankam; gesendet wird höchstens einmal.
- [x] Nennt Claude die Session drei Minuten ohne Prozess oder gar nicht, endet der Lauf mit dem Grund; ohne einen Zug heißt er „Session ohne Verlauf“.
- [x] Ein Lauf mit dem echten Claude setzt die Session mit der Antwort fort, je einmal nach `blocked` und nach `done`.
  - Prüfung: standard · Lauf von Hand · manual
  - Beleg: manual · Lauf von Hand, Windows 11, Claude Code 2.1.355, 2026-12-25, Stand 2fc53de3a

## Comments

- 2026-12-25 · Umgesetzt. Alte Fassung: 11 der neuen und angepassten Tests rot.
- 2026-12-25 · Offen: Eine Session mit `blocked` ohne `pid` und `status` (der Prozess ist weg) hält Minimap nicht an, denn die Liste sagt nicht, ob sie auf eine Antwort oder eine Erlaubnis wartete. Eine beantwortete Rückfrage endet dann nach etwa einer Minute mit „braucht dich“ statt still zu warten. Ein Lauf mit Entscheidungsseite wartet weiter.
- 2026-12-25 · `src/main/sandbox/workers.ts` zählt `done` ohne Prozess weiter als belegt: Vor dem Löschen einer Sandbox ist das die vorsichtige Seite.
- 2026-12-25 · Von Hand geprüft mit echtem Claude (Windows 11, Claude Code 2.1.355, Haiku, Stand aa705176c; Läufe von Hand in die Laufdatei eingetragen, Frage als Entscheidungsseite). **Das Anhalten geht jetzt**, mit offenem Terminal, je einmal nach `idle`/`blocked` und `idle`/`done`: Stopp bestätigt, Lauf geht nach `resuming`. **Das Fortsetzen scheitert** aus zwei Gründen, das Kriterium bleibt offen:
  1. `verifiedFlags` (`src/main/adapters/claude-provider/background-options.ts`) lehnt die gespeicherten Optionen ab, mit denen Minimap Sessions startet; gemessen an zwei Sessions, die die App gestartet hat. Gespeichert sind `--name=…`, `--mcp-config=…`, `--model`; verlangt sind `--setting-sources ''`, `--strict-mcp-config`, `--settings` und ein Modus. `parseFlags` kennt weder die Form `--flag=wert` noch `--mcp-config`. Für den Autopiloten folgt dasselbe aus den Aufzeichnungen: Keine unter `fixtures/cli-aufrufe/claude-autopilot/`, `claude-background/` und `claude-terminal/` enthält `--setting-sources`. Die Session bleibt angehalten, der Lauf endet mit „braucht dich“, dann „hängengeblieben“, ohne Grund. Die Tests speichern nur die verlangten Flags.
  2. Auch mit passenden Optionen reicht die Zeit nicht: Die Frist von 15 s (`run` in `src/main/adapters/claude-provider/background-turns.ts`) beginnt vor der Prüfung `guard`. Gemessen auf dem ausgelasteten Rechner: Prüfung 15,5 s, Antwort des Aufrufs nach 21,1 s. Braucht die Prüfung länger als die Frist, startet nichts (`src/main/adapters/platform/claude-print-process.ts:181`); ist sie knapp vorher fertig, startet der Aufruf und wird gleich beendet (`:226`). So war es in allen drei Versuchen: Zweimal kam die Nachricht nicht an, einmal doch: Die Session arbeitete weiter, während der Lauf „hängengeblieben“ zeigte. Nur zur Messung auf 60 s gestellt (nicht übernommen), wurde der Lauf `resumed`, und dieselbe Session bekam die Nachricht.
- 2026-12-25 · Eine Session mit passenden Optionen hat kein `minimap`-MCP (`--strict-mcp-config` ohne `--mcp-config`): Sie fand `get_response` nicht und konnte die Antwort der Entscheidungsseite nicht lesen.
- 2026-12-25 · `blocked` ohne `pid` und `status` kommt vor, wenn der Prozess einer wartenden Session endet (hier selbst beendet). Claude startete ihn nach etwa 20 Sekunden neu, denn der Hintergrunddienst lief. Der Lauf mit Entscheidungsseite wartete rund 80 Sekunden lang und hielt die Session danach an. Eine fremde Session stand dauerhaft so in der Liste. Das Ende nach einer Minute bei einer beantworteten Rückfrage ist nicht beobachtet.
- 2026-12-25 · Nicht geprüft: der Weg über `**Frage:**` im Posteingang. Er braucht eine Session mit `--bg` in einem eigenen Repo, und dem muss der Nutzer in Claude vertrauen.
- 2026-12-25 · Nach der Prüfung mit echtem Claude geändert. Als Herkunft zählt der Lauf im Speicher; er entsteht nur aus einem Ticketlauf des Autopiloten. Die Prüfung der Isolation (Q28) fällt damit weg: Keine Session aus `--bg` hat sie. **Q28 war eine Entscheidung des Nutzers; er hat die Abweichung am 2026-12-25 bestätigt** (Vermerk in der Spec von cli-aufrufe).
- 2026-12-25 · Die Tests nehmen die gespeicherten Optionen jetzt aus den Aufzeichnungen echter Starts, dazu eine Prüfung von 16 s. Alte Fassung: 29 der 35 Tests in background-turns.platform.test.ts rot.
- 2026-12-25 · Die Frist je Aufruf ist 60 s. Danach sieht Minimap bis zu 60 s im Verlauf nach, ob die Nachricht einmal öfter darin steht als vorher. Die Liste genügt nicht: Auch der Nutzer kann die Session geweckt haben.
- 2026-12-25 · Drei Minuten statt einer, weil Claude eine Session nach 20 bis 80 s oft selbst neu startet.
- 2026-12-25 · Noch mit echtem Claude zu prüfen: `get_response` nach dem Fortsetzen (die MCP-Datei bekommt kurz davor ein neues Token), und dass der Verlauf die gesendete Nachricht zeigt.
- 2026-12-25 · CI des Entwurfs grün auf 749bbf945 (Lauf 51712684700).
- 2026-12-25 · Nachgeprüft mit echtem Claude (Claude Code 2.1.355, Haiku, unveränderter Stand 2fc53de3a; Läufe von Hand in die Laufdatei eingetragen, Frage als Entscheidungsseite, Sessions ohne eigenen Modus gestartet). Drei Läufe: nach `blocked` und nach `done` mit offenem Terminal, dazu nach `blocked` ohne Terminal und nach einem Neustart der App. Jedes Mal ging dieselbe Session weiter, las die Antwort mit `get_response`, trug sie ins Ticket ein und setzte es auf `resolved`; der Lauf endete als „in-review“. Ohne Terminal hält Minimap schon vor der Antwort an.
- 2026-12-25 · `claude --bg --resume` behält die Session-ID; eine Kopie entstand nicht, ihr Weg in der App ist also nicht mit echtem Claude geprüft.
- 2026-12-25 · Die gesendete Nachricht steht im Verlauf als gewöhnliche Nutzernachricht (`type: user`, `message.content` als Text). `readHistoryFile` mit dem Vergleich aus `resume.ts` (im Test nachgestellt) findet sie an zwei echten Verläufen genau einmal, mit gleichem Text. Kein Aufruf überschritt 60 s; der Weg über die Frist ist nur so belegt.
- 2026-12-25 · „Alles erlauben“: `savedBackgroundOptions` lehnt die Kopie eines echten Datensatzes mit diesem Modus in drei Schreibweisen mit `session-bypass` ab. Der Hinweis am Lauf ist in der laufenden App nicht geprüft: Das verlangte eine solche Session oder einen Eingriff in die Daten von Claude.
- 2026-12-25 · Der Datensatz des Jobs führt weder `pid` noch `status`. Bei `done` nennt `savedBackgroundOptions` darum auch eine laufende Session angehalten; vor dem Senden entscheidet die Liste (`stillStopped`).

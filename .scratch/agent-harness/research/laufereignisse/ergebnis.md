# Laufereignisse: Vergleich, Vorschlag und Bezug zu M15/62

Recherche zu [agent-harness/03](../../issues/03-gemeinsame-laufereignisse.md), 19. Dezember 2026. Nur gelesen, nichts gebaut. Stände:

- `main` @ `b81bb1bce` (Ereignissystem aus ADR 0027 seit PR #49, gemergt am 18. Dezember 2026)
- `minimap/architecture/feature` @ `33d7f1bc5` (ADR 0033, Plan `ereignisse-workflows-git.md`, Tickets architecture/123 bis 133)
- `codex/m15-arbeitsstand` @ `75ff93c93` (M15, Draft-PR #100, offen)

## 1. Gegenüberstellung

Die Spalte „Lesen“ sagt, was ein Leser mit einem unbekannten Feld tut. Dort steht der Konflikt mit der Regel aus B7.

| Quelle (Stand) | Name | Nutzlast | Zustellung | Aufbewahrung | Lesen |
|---|---|---|---|---|---|
| Kern-Katalog, ADR 0027 (`main` b81bb1bce: `src/shared/contract/events/`, `docs/ereignisse.md`) | `<bereich>.<was-geschah>`, 11 Ereignisse aus `session`, `ticket`, `environment`, `terminal`, `files`, `extension` | Hülle `{name, id, at, payload}`, `id` = `<startkennung>:<nummer>`. Nutzlast nur aus markierten Kennungen, Picklisten und Literalen, keine Zahlen (Lint `tests/lint/ereignisse-des-kerns.test.ts`) | Port `EventSink`, eine Stelle je Ereignis (`ORIGINS`). Live an Fenster, Erweiterungs-Host und lokale Clients mit Quittung und Gegendruck. Nachlesen mit `events.since(cursor)`, höchstens 500 auf einmal | Journal `userData/events/JJJJ-MM-TT[.n].jsonl`, 7 Tage und 50 MB, Teile zu 5 MB | `coreEvent()` baut `v.object`: Valibot 1.6 entfernt unbekannte Schlüssel. Eine Zeile mit unbekanntem Namen oder unbekanntem Wort wird übersprungen (`read.ts`) |
| Ereignisse von Nutzer-Erweiterungen (`main` b81bb1bce, erweiterungen/16) | `ext.<id>.<was-geschah>` | Objekt aus Wörtern, höchstens 20 Felder | derselbe Sink, Kanal `events.extension` | dasselbe Journal | ohne App roh gelesen |
| Ereignisse von Kern-Erweiterungen, ADR 0033 (`minimap/architecture/feature` 33d7f1bc5, 123 und 127) | `<erweiterung>.<was-geschah>`, etwa `inbox.message-received`, `worktrees.added` | wie beim Kern | wie beim Kern; fehlen, solange die Erweiterung aus ist | dasselbe Journal | wie beim Kern |
| Workflow-Läufe, geplant (architecture/128, ebd., `ready-for-agent`) | `workflow.run-started`, `.run-waiting`, `.run-resumed`, `.run-ended`, `.task-ended`, `.activation-changed` | `run`, `workflow`, `environment`, `trigger`, `source` (Lauf-ID), `for` (`human`, `event`, `timer`, `agent`), `outcome` (`completed`, `failed`, `stopped`, `cancelled`) | eine Stelle: der Übergang, der den Prüfpunkt schreibt | dasselbe Journal | wie beim Kern |
| Git, geplant (architecture/131, ebd.) | `git.branch-changed`, `.head-moved`, `.status-changed`, `.upstream-changed` | `environment`, `checkout`, Branch-Namen, Hashes, Zustandswörter. Kein `run`, keine Art des Commits | Wächter, gebündelt in 250 ms | dasselbe Journal | wie beim Kern |
| Laufjournal der Workflows, workflows/12 (`main` b81bb1bce: `src/shared/workflows/journal.ts`, `src/main/workflows/runs/storage.ts`) | Prüfpunkte mit `kind` (20 Wörter: `start`, `blocked`, `pause`, `ask`, `answer`, `complete`, `fail` …) | ganzer Zustand der Engine je Prüfpunkt, Definition, `source`, `blockedBy`; enthält Inhalte | Anfragen `workflow-runs.*`; Push `workflow-runs.changed` (Text) an Fenster | `userData/workflow-runs.json`, ein Dokument für alle Umgebungen; keine Grenze gefunden in `storage.ts` | `v.strictObject`: Ein unbekanntes Feld macht die ganze Datei `corrupt` |
| Verlauf des Autopiloten, always-on-agents/07 (`main` b81bb1bce: `src/shared/autopilot/runs.ts`, `src/main/autopilot/runs-store.ts`) | ein Eintrag je Lauf (Ticket), `result` aus `RUN_OUTCOMES` (`running`, `in-review`, `check-red`, `needs-you`, `stuck`, `prepare-failed`, `start-failed`) | Ticket, Titel, Start, Ende, Grund, gekürzte Ausgabe (`output`) | Push `autopilot.changed` mit dem ganzen Stand an die Fenster des Ordners | `userData/autopilot-runs.json`, je Ordner die letzten 50 (`MAX_RUNS`) | `v.object`, ungültige Einträge fallen einzeln weg |
| Zustelljournal der Inbox (`main` b81bb1bce: `src/main/agent-inbox/delivery-journal.ts`, `src/main/adapters/app-data/inbox-journal.ts`) | Einträge mit `version` 1 oder 2 (einzige Quelle mit Schemaversion) | Zustellungen, Freigaben, `runId`, Fingerabdrücke, Einstellungen | intern; Kanäle `inbox.*` | `userData/agent-inbox/<sha256>.jsonl`, nur anhängen, ein halbes Ende wird abgeschnitten; keine Altersgrenze gefunden | `v.object`, Teile darin `v.strictObject` (`migration`) |
| Strom nativer Sessions (`main` b81bb1bce: `src/shared/sessions/native-session.ts`, `src/shared/contract/native.ts`) | `native.updated` mit `kind`: `started`, `steered`, `text-delta`, `tool`, `requested` (`question`, `command`, `file`), `resolved` (`approve`, `deny`, `reply`, `unknown`), `completed`, `interrupted`, `failed` (`nativeReason`), `connection-lost`, `closed`, `context-usage` | `sessionId`, `runId`, `sequence`; dazu Inhalte: Textstücke, Vorschau einer Änderung bis 256 KiB | Push an Fenster der Umgebung, Schlüssel `sessionId`; `native.replay` ab `sequence` | nicht geprüft (Speicher hinter `agent-session-data`) | `v.strictObject` |
| Logs, architecture/120 (`main` b81bb1bce: `src/main/diagnostics/logger.ts`) | `operation` (frei) | eine JSON-Zeile `{at (ISO), level, requestId?, operation, …}`, ohne Inhalte von Nutzern | Datei `main.log` und stdout | 1 MiB je Datei mit Rotation | kein Leser im Code; für Menschen und Log-Sammler |
| M15 Ticket 62, Arbeitsstände (`codex/m15-arbeitsstand` 75ff93c93: `.scratch/native-agent-sessions/issues/62-ereignisse.md`, M15-ADR 0027 „Arbeitsstand und Projekt“) | keine Namen; Anlässe: Aufgabe fertig, Test grün oder rot, Dateien, Blocker, Commit, Merge, CI, Ticketstatus, Sessionbindung | „mit Herkunft und Zeitpunkt“, dazu Arbeitskopie, Ausführung, ursprüngliche Zuordnung | offen; Vorgabe „kein neuer CI-Abfragedienst“ | offen | offen |

Nicht gesichtet: das `mail-journal` aus Draft-PR #111 und das Journal des Studios.

## 2. Was daraus folgt

- **Der Katalog ist eine weitere Sicht, kein Ersatz.** Die Journale halten Zustand und Inhalte. Der Katalog meldet nur Übergänge mit Kennungen. Das deckt sich mit Leitidee 4 der Spec und widerlegt Annahme A-03 der FreeHand-Recherche: Ein gemeinsames Format ersetzt die Journale nicht.
- **Die Regel „unbekannte Felder ignorieren“ gilt im Katalog schon.** Hülle und Nutzlast sind `v.object` (`coreEvent()`, `extEventSchema`; der Journal-Leser parst mit `anyEventSchema`). `object()` in Valibot 1.6.0 übernimmt nur die bekannten Schlüssel und weist unbekannte nicht ab (im Code von Valibot gelesen, nicht durch einen Test in Minimap belegt). Unbekannte Namen überspringt der Journal-Leser. Der Konflikt mit den geschlossenen Schemas liegt bei den Wörtern: Ein neues Wort in einer Pickliste macht die Zeile für ältere Leser ungültig, und sie wird übersprungen. Die Laufjournale (`workflow-runs.json`, nativer Strom) lesen strikt. Für sie gilt die Regel nicht, und das bleibt so, weil sie keine Schnittstelle nach außen sind.
- **Eine Schemaversion je Zeile (B7, `schema: 1`) passt nicht zur Hülle.** Der Lint verlangt „Hülle genau `name`, `id`, `at`, `payload`“, und `docs/breaking-changes.md` macht Hülle und Dateinamen zur Schnittstelle der CLI. Ein Feld `schema` in der Hülle wäre ein Bruch. In der Nutzlast erlaubt der Lint Literale; `schema: 1` je Ereignis wäre dort möglich, wiederholt aber nur, was der Name schon sagt.

## 3. Vorschlag: Ereignisse eines Agentenlaufs

**Was ein Agentenlauf ist.** Im Glossar ist ein **Turn** „ein einzelner Auftrag“ in einer Laufzeit. Im nativen Strom bekommt jeder Turn eine eigene `runId` (`started` bis `completed`, `interrupted` oder `failed`). Ein Agentenlauf ist hier also ein Turn einer nativen Session (Ebene **N**). Auf Ebene **T** sieht Minimap keine Turns, dort gelten weiter `session.status-changed` und `session.ended`. Läufe des Autopiloten (ein Ticket, eine Terminal-Session, Ebene **H**) und der Workflows haben eigene Ereignisse ihres Bereichs. Gemeinsam sind Endungen und Feldnamen, nicht der Namensraum und nicht jede Wortmenge.

**Gemeinsamer Wortschatz** (aus architecture/128 übernommen):

- Endungen `run-started`, `run-waiting`, `run-resumed`, `run-ended`.
- Felder `run` (Lauf-ID), `environment`, `sessionId` (dieselbe Marke `SessionId` wie in `session.*`; `nativeSessionId` ist `sessionIdSchema` mit UUID), `for` (worauf ein Lauf wartet), `outcome` (wie er endete), `limit` (welche Grenze, nur nach einer Grenze), `origin` (wer ihn startete: `human`, `workflow`, `autopilot`, `inbox`) und `source` (Lauf-ID des auslösenden Laufs, kann fehlen).
- Die Wortmengen gehören dem Bereich. Wo die Bedeutung gleich ist, ist auch das Wort gleich. `for` nimmt aus 128 `human`, `event`, `timer` und `agent` und bekommt `limit` dazu. `outcome` teilt `completed`, `failed`, `stopped` (durch eine Grenze oder den Host) und `cancelled` (durch einen Menschen) und bekommt `unknown` (Ende nicht beobachtet). `unknown` fehlt in 128 bisher; M15/62 braucht es („unbekannte Ergebnisse nicht erfinden“). Der Autopilot behält seine eigenen Wörter (`in-review`, `check-red`, `stuck`, `prepare-failed`, `start-failed`), weil sie mehr sagen als die gemeinsamen.

**Ereignisse der nativen Läufe** (Bereich `native`, Besitzer native-agent-sessions, nach ADR 0033 heißt der Bereich wie sein Besitzer):

| Anlass | Ereignis | Nutzlast | Stelle |
|---|---|---|---|
| Start | `native.run-started` | `environment`, `sessionId`, `run`, `provider` (Wort), `origin`, `source` (kann fehlen) | Übergang zu `started` im nativen Zustand |
| Turn | kein eigenes Ereignis | — | Der Turn ist der Lauf: Beginn und Ende melden `run-started` und `run-ended`. Ein Ereignis je Werkzeug, Textstück oder Kontextstand wäre hochfrequent (Q34) und hätte Zahlen in der Nutzlast. Auf T sieht Minimap keine Turns. |
| Rückfrage | `native.run-waiting` | `run`, `sessionId`, `for: 'human'`, `ask: 'question'`, `request` (Kennung) | `requested` mit `kind: 'question'` |
| Freigabe | `native.run-waiting` | `run`, `sessionId`, `for: 'human'`, `ask` (`command`, `file`), `request` | `requested` mit `kind` `command` oder `file` |
| Antwort oder Entscheid | `native.run-resumed` | `run`, `request`, `decision` (`approve`, `deny`, `reply`, `unknown`) | `resolved` |
| Grenze erreicht | kein eigenes Ereignis: `native.run-waiting` mit `for: 'limit'` (Lauf hält an) oder `native.run-ended` mit `outcome: 'stopped'` (Lauf endet), beide mit `limit` | `limit`: Wörter aus laufgrenzen/01, noch offen | die Stelle des Laufs, nicht die Prüfung der Grenze |
| Ende mit Ergebnis | `native.run-ended` | `run`, `sessionId`, `outcome` (Grundwörter), `reason` (Wort aus `nativeReason`, nur bei `failed`) | `completed` → `completed`; `interrupted` → `cancelled` oder nach einer Grenze `stopped`; `failed` → `failed` mit `reason`; `closed` oder `connection-lost` mitten im Lauf → `unknown` |

**Warum kein `limit.reached`:** Eine Grenze, die einen Lauf beendet, ergäbe sonst zwei Meldungen für ein Geschehen (`limit.reached` und `run-ended`), und das verbietet ADR 0027. Eine gemeinsame Stelle für alle Bereiche widerspräche `ORIGINS` (eine Datei je Ereignis) und dem Grundsatz der Spec, keinen gemeinsamen Laufzeitkern zu bauen; laufgrenzen/01 baut auf den getrennten Budgetmodellen der Bereiche auf. Wer jede erreichte Grenze sehen will, filtert `*.run-waiting` und `*.run-ended` auf das Feld `limit`. Bei Workflows steht der Grund schon im Laufjournal (`blockedBy: 'budget'`); `workflow.run-waiting` bekäme daraus `for: 'limit'`.

Eine erschöpfte Quote des Anbieters ist keine Grenze von Minimap. Sie endet als `failed` mit `reason: 'rate-limited'`. Hinweise auf den Kontext bei 70, 85 und 95 % (M15, D41) sind keine Laufereignisse. Sie bräuchten Zahlen oder eigene Stufenwörter, und Minimap verdichtet nicht ungefragt.

**Autopilot** (Bereich `autopilot`, Besitzer always-on-agents): `autopilot.run-started` (`environment`, `ticket`, `sessionId`, `origin`: `autopilot` oder `human` bei „Erneut starten“) und `autopilot.run-ended` (`ticket`, `outcome` aus den endgültigen Wörtern von `RUN_OUTCOMES`). Stelle: der Wächter (`startedRun`, `observedRuns`). Ein eigenes Warten meldet der Autopilot nicht: *braucht dich* meldet schon `session.status-changed`. Zweimal dasselbe zu melden verbietet ADR 0027.

**Doppelte Meldung, zu prüfen.** Erscheint eine native Session auch in `claude agents`, meldet `session.status-changed` *braucht dich* aus der Abfrage und `native.run-waiting` dasselbe aus dem Protokoll. Ist das so, gilt: `session.*` meldet den Status der Session, `native.run-*` den Grund im Lauf. Das muss beim Bau festgehalten oder ausgeschlossen werden.

**Schemaversion und Leseregel:**

1. Der Katalog hat die Schemaversion **1**. Sie steht nicht in jeder Zeile, sondern im Manifest und in `list_events` (neues Feld der Laufzeitbeschreibung) und in `docs/breaking-changes.md` beim Journal.
2. **Leser ignorieren unbekannte Felder.** Für den Kern gilt das durch `v.object` schon. Die CLI und Erweiterungen bekommen die Regel in `docs/ereignisse.md`.
3. Erlaubt ohne neue Version: neue Ereignisse und neue Felder, die fehlen dürfen. Ein neues Wort in einer bestehenden Pickliste ist ein Bruch für ältere Leser (die Zeile wird übersprungen) und steht in `breaking-changes.md`. Eine geänderte Bedeutung bekommt einen neuen Namen. Version 2 bräuchte es erst, wenn sich Hülle oder Dateinamen ändern.
4. Konflikt mit B7: kein `schema: 1` je Zeile, weil die Hülle Schnittstelle der CLI ist. Ob die Version stattdessen als Literal in jede Nutzlast soll, entscheidet der Nutzer (offene Frage 1).

## 4. Ereignisstrom (#49) und M15/62

**Ergebnis: ein Katalog und ein `EventSink`. M15 bekommt keinen zweiten Strom, sondern eine Zuordnung als eigenen Zustand.**

- #49 ist auf `main`: geschlossene Liste, eine Stelle je Ereignis, Journal mit Cursor. M15/62 ist ein Leser. Es abonniert den Katalog und liest nach dem Öffnen über `events.since` nach.
- „Herkunft und Zeitpunkt“ liefert die Hülle: `name` mit der einen Stelle (`ORIGINS`) ist die Herkunft, `at` der Zeitpunkt. „Wirkt höchstens einmal“ erfüllt ein Satz verarbeiteter `id`.
- **Was M15 selbst halten muss, ist die Zuordnung, kein Ereignis.** M15-ADR 0027 verlangt, dass ein Ereignis seine ursprüngliche Zuordnung behält und ein Sessionwechsel es nicht umlenkt. Der Kern kennt keine Arbeitsstände, und ein nachgelesenes Ereignis kommt nach dem Wechsel. M15 braucht darum eine Bindungsgeschichte (Session oder Arbeitskopie → Arbeitsstand, mit Zeitspanne) und ordnet jedes Ereignis nach `at` zu, nicht nach dem Zeitpunkt des Lesens. Das ist der benannte Grund für ein zweites Ding: ein Zuordnungsbuch in M15, kein zweiter Katalog und kein zweiter Sink.
- **Grenze der Zuordnung.** `git.*`, `ticket.*` und `files.*` tragen bewusst weder Lauf noch Session (131: die Wächter kennen den Schreiber nicht), `session.status-changed` trägt keine Umgebung. Arbeiten zwei Sessions in derselben Arbeitskopie für verschiedene Arbeitsstände, kann auch die Bindungsgeschichte einen Commit oder eine Dateiänderung nicht sicher einem zuordnen. Dann gilt die Regel aus M15-ADR 0027: Bei unsicherer Zuordnung entscheidet der Nutzer. Sicher zuordnen lassen sich nur Ereignisse mit `sessionId` oder `run` (`native.run-*`, `session.*`) und solche aus einer Arbeitskopie mit genau einer gebundenen Session.
- **Lücke im Journal.** Das Journal hält 7 Tage. Eine Pause eines Arbeitsstands dauert oft länger. Läuft der Cursor ab (`expired`), vergleicht M15 bei der Rückkehr den Zustand einmal, wie es architecture/129 für Workflows plant. Daraus entsteht ein Angebot, keine stille Übernahme (passt zu D32).
- **Abdeckung der Anlässe aus 62:**

| Anlass (62) | Ereignis | Lücke |
|---|---|---|
| Aufgabe abgeschlossen | `native.run-ended`, `workflow.task-ended` (128) | — |
| Test grün oder rot | keines | Kein Ereignis und keine Quelle ohne Inhalt. Bleibt „unbekannt“ oder kommt aus `native.run-ended` eines Testbefehls nur mit eigener Erkennung. Offene Frage 4 |
| Dateien | `files.changed` (Ordner) | nur Ordner, ohne Session; Einzelheiten über die API |
| Blocker | `ticket.changed` | Inhalt über die API lesen |
| Commit | `git.head-moved` (131) | ohne Session; bei mehreren Sessions in einer Arbeitskopie nicht sicher zuzuordnen |
| Merge | `git.head-moved` (131) | 131 meldet keine Art des Commits. Merge nur über die Git-Lesefunktionen (132) erkennbar |
| CI | keines | 62 verbietet einen neuen Abfragedienst. Bleibt manuell oder unbekannt |
| Ticketstatus | `ticket.moved`, `ticket.changed` | — |
| Sessionbindung | `session.*`, `native.run-started` | Die Bindung an den Arbeitsstand ist M15-Zustand |

- **ADR-Nummern.** M15 vergibt 0027 bis 0032. Auf `main` sind 0027 (Ereignisse) und 0028 (Einträge in Projektdateien) schon belegt, auf `minimap/architecture/feature` dazu 0033. Die neuen Nummern vergibt der Merge.

### Kommentar für PR #49 (gemergt; als Nachtrag oder für das Folge-Issue)

> Nachtrag aus agent-harness/03 (Laufereignisse): Der Katalog aus ADR 0027 trägt auch die Läufe. Workflows (architecture/128), native Sessions und Autopilot sollen denselben Wortschatz nutzen (Endungen `run-started`, `run-waiting`, `run-resumed`, `run-ended`, Felder `run`, `for`, `outcome`, `limit`, `origin`, `source`; Wortmengen je Bereich, gleiche Bedeutung gleiches Wort). Zwei Punkte betreffen den Katalog selbst: (1) Die Regel „Leser ignorieren unbekannte Felder“ gilt dank `v.object` schon (aus dem Code gelesen, kein Test), steht aber nicht in `docs/ereignisse.md`. Ein neues Wort in einer Pickliste lässt ältere Leser die Zeile überspringen und gehört deshalb in `docs/breaking-changes.md`. (2) Es gibt keine Schemaversion. Vorschlag: Version 1 im Manifest und in `list_events`, nicht in der Hülle, weil die Hülle Schnittstelle der CLI ist. M15 (#100) liest denselben Strom; einen zweiten Sink gibt es nicht. Einzelheiten: `.scratch/agent-harness/research/laufereignisse/ergebnis.md`.

### Kommentar für PR #100 (M15)

> Aus agent-harness/03 (Laufereignisse): Ticket 62 kann auf dem Ereignisstrom aus ADR 0027 aufbauen, der seit #49 auf `main` ist. Er bringt einen Katalog, einen `EventSink`, ein Journal mit Cursor (7 Tage, 50 MB) und `events.since`. „Herkunft und Zeitpunkt“ sind `name` und `at` der Hülle. „Wirkt höchstens einmal“ ist ein Satz verarbeiteter `id`. Was 62 selbst braucht, ist eine Bindungsgeschichte (Session oder Arbeitskopie → Arbeitsstand mit Zeitspanne), damit ein nachgelesenes Ereignis nach `at` zugeordnet wird und nicht nach dem Wechsel. Ein eigener Ereignisstrom oder Sink in M15 ist nicht nötig. Lücken im Katalog: Testergebnisse und CI haben keine Quelle, Merge ist von anderen Commits nicht zu unterscheiden (architecture/131), und nach einer Pause über 7 Tage ist der Cursor abgelaufen. Dann vergleicht M15 einmal den Zustand, wie architecture/129 für Workflows. Grenze: `git.*`, `ticket.*` und `files.*` tragen keine Session. Arbeiten zwei Sessions in einer Arbeitskopie für verschiedene Arbeitsstände, bleibt die Zuordnung unsicher, und nach eurer eigenen Regel entscheidet dann der Nutzer. Außerdem stoßen die ADR-Nummern 0027 und 0028 mit `main` zusammen (dort Ereignisse und Projektdateien), auf dem Architektur-Branch ist auch 0033 belegt; die neuen Nummern vergibt der Merge. Einzelheiten: `.scratch/agent-harness/research/laufereignisse/ergebnis.md` auf `feature/agent-harness`.

## 5. Vorgeschlagene Bautickets (nicht angelegt)

Gebaut wird erst nach einer Entscheidung des Nutzers. Je Ticket ein Vorschlag mit Titel und Bereich:

1. **architecture/128 ergänzen, kein neues Ticket:** `outcome` um `unknown` erweitern, `for` um `limit`, dazu das Feld `limit`; `origin` neben `source`; `source` als Lauf-ID jeder Art. Vor dem Bau von 128 klären, weil dort der Wortschatz entsteht. Hinweis an 128: Der Bereich `workflow` bezeichnet im Vertrag schon das Board (`workflow.snapshot`, `workflow.config-changed`). `workflow.run-*` stößt nicht mit einem Namen zusammen, mischt aber zwei Bedeutungen.
2. **native-agent-sessions: „Läufe nativer Sessions als Ereignisse (`native.run-*`)“.** Blockiert von architecture/123, 125 und 128 (Wortschatz).
3. **always-on-agents: „Läufe des Autopiloten als Ereignisse (`autopilot.run-started`, `autopilot.run-ended`)“.** Blockiert von architecture/123 und 125 und der Klärung, ob der Autopilot Kern-Erweiterung wird (erweiterungen/33).
4. **laufgrenzen:** kein eigenes Ereignis. laufgrenzen/01 legt die Wörter für `limit` fest; die Bautickets 2 und 3 und architecture/128 übernehmen sie.
5. **erweiterungen oder architecture: „Schemaversion und Leseregel des Ereigniskatalogs“** (Version im Manifest und in `list_events`, Regel in `docs/ereignisse.md`, Picklisten-Regel in `breaking-changes.md`). Klein; könnte in architecture/126 aufgehen.
6. **M15/62** braucht kein neues Ticket, sondern geänderte Kriterien im Draft-PR #100 (Kommentar oben).

## 6. Offene Fragen für den Nutzer

1. Schemaversion: nur im Manifest und in `list_events` (Vorschlag) oder zusätzlich als Literal `schema: 1` in jeder Nutzlast (B7-nah, vom Lint erlaubt)?
2. Bereichsname der Agentenläufe: `native.run-*` (Besitzer, ADR 0033) oder neutral `agent.run-*`?
3. Grenze erreicht nur als `for: 'limit'` und `outcome: 'stopped'` mit Feld `limit` (Vorschlag), oder doch ein eigenes Ereignis, mit dem Preis einer doppelten Meldung?
4. Testergebnisse für M15/62: ohne Quelle „unbekannt“ lassen, oder einen Testbefehl in einem nativen Lauf erkennen (`native.run-ended` mit Art des Befehls)?
5. Ziehen architecture/127 bis 132 in ihre Bereiche? Davon hängt ab, wo die Tickets 2 bis 5 stehen.

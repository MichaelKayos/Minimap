# 101: Läufe nativer Sessions als Ereignisse (`agent.run-*`)

**What to build:** Jeder Turn einer nativen Session meldet Beginn, Warten und Fortsetzen als typisierte Ereignisse an den gemeinsamen Ereigniskatalog; das Ende meldet weiter das gebaute `session.run-finished`, unverändert bis auf ein optionales `run`. Die Journale der Bereiche bleiben.

**Type:** task

**Blocked by:** architecture/123, architecture/125, architecture/128

**Status:** needs-triage — geparkt, bis jemand Laufkennung, Wartegrund oder Entscheid braucht

[agent-harness/03](../../agent-harness/issues/03-gemeinsame-laufereignisse.md) · [Ergebnis, Abschnitt 3](../../agent-harness/research/laufereignisse/ergebnis.md#3-vorschlag-ereignisse-eines-agentenlaufs) · ADR 0027 (Ereignisse als typisierter Strom mit Journal) · ADR 0033

Entscheidung des Nutzers am 2026-12-19: Der Bereichsname der Agentenläufe ist neutral `agent.run-*`, nicht `native.run-*`. Ein Agentenlauf ist ein Turn einer nativen Session (Ebene N, eine `runId`). Auf Ebene T sieht Minimap keine Turns; dort gelten weiter `session.status-changed` und `session.ended`.

## Ereignisse

| Anlass | Ereignis | Nutzlast |
|---|---|---|
| Start | `agent.run-started` | `environment`, `sessionId`, `run`, `provider`, `origin`, `source` (kann fehlen) |
| Rückfrage, Freigabe, Grenze | `agent.run-waiting` | `run`, `sessionId`, `for` (`human`, `limit`, …), bei `human` `ask` und `request` |
| Antwort oder Entscheid | `agent.run-resumed` | `run`, `request`, `decision` (`approve`, `deny`, `reply`, `unknown`) |
| Ende | `session.run-finished` (gebaut, `src/shared/contract/events/session.ts:34`), kein eigenes `agent.run-ended` | heute `sessionId`, `kind`, `provider`, `environment`, `result` (`completed`, `interrupted`, `failed`, `unknown`); dazu optional `run`. Kein `limit`, kein `reason`: Der Grund steht in `lastRun` (session-ereignisse Q6, Q9, Q15) |

- Eine erreichte Grenze hat **kein eigenes Ereignis**: nur `agent.run-waiting` mit `for: 'limit'`.
- Das Ende hat **kein zweites Ereignis** (ADR 0027): `session.run-finished` bleibt das eine Ende eines Laufs. Ein neues Feld dort ist optional; ein neues Wort in `RUN_RESULTS` (etwa `stopped`) steht in `docs/breaking-changes.md`.
- Die Schemaversion ist **1** und steht im Manifest und in `list_events`, nicht in jeder Nutzlast. Leser ignorieren unbekannte Felder.
- Das Ende einer Verbindung mitten im Lauf (`closed`, `connection-lost`) meldet `result: 'unknown'`; ein Ergebnis wird nie erfunden.

## Abnahmekriterien

- [ ] `agent.run-started`, `agent.run-waiting` und `agent.run-resumed` stehen im Katalog (Schemas mit Valibot, eine Datei je Ereignis nach `ORIGINS`), mit den Feldern der Tabelle und Wörtern in beiden Sprachkatalogen, wo sie angezeigt werden. Es gibt kein `agent.run-ended`; `session.run-finished` bekommt höchstens das optionale Feld `run`, kein `limit` und kein `reason`; alte Leser bleiben gültig.
  - Prüfung: standard · Unit-Test der Schemas, auch mit unbekannten Feldern · manual
- [ ] Der native Zustand meldet `agent.run-*` an den Stellen `started`, `requested` und `resolved`; das Ende (`completed`/`interrupted`/`failed`/`closed`) meldet nur `session.run-finished`, wie heute. Ein Turn meldet jedes Ereignis höchstens einmal (ADR 0027). Es gibt kein Ereignis je Werkzeug, Textstück oder Kontextstand.
  - Prüfung: review · Test mit Fake-Anbieter: eine Folge je Ausgang, keine Doppelmeldung · manual
- [ ] Eine Grenze erscheint nur als `for: 'limit'` in `agent.run-waiting`; es gibt kein Ereignis `limit.reached`.
  - Prüfung: review · Test: Grenzfall liefert genau ein Ereignis mit `limit` · manual
- [ ] Ein Ende ohne beobachtetes Ergebnis meldet `result: 'unknown'` in `session.run-finished`. Eine erschöpfte Quote des Anbieters endet als `failed`; den Grund `rate-limited` liest man aus `lastRun`, nicht aus dem Ereignis.
  - Prüfung: standard · Unit-Test je Ausgang · manual
- [ ] Die Schemaversion 1 steht im Manifest und in `list_events`, nicht in der Nutzlast; die Leseregel steht in `docs/ereignisse.md`. Ein neues Wort in einer bestehenden Pickliste ist in `docs/breaking-changes.md` vermerkt.
  - Prüfung: standard · Dokumentenvergleich und Test von `list_events` · manual
- [ ] Wo eine native Session auch als Hintergrund-Session in `claude agents` erscheint, ist festgehalten oder ausgeschlossen, dass `session.status-changed` und `agent.run-waiting` dasselbe doppelt melden (`session.*` meldet den Status, `agent.run-*` den Grund im Lauf).
  - Prüfung: review · Vermerk im Ticket und Test · manual

## Comments

- 2026-12-20, Triage: Status bleibt (blockiert von architecture/123, 125 und 128, alle nicht gebaut; `ready-for-agent` wäre falsch). Entschieden: Für das Ende wird das gebaute `session.run-finished` (`src/shared/contract/events/session.ts:34`) wiederverwendet; dieses Ticket fügt nur `agent.run-started`, `agent.run-waiting` und `agent.run-resumed` hinzu (ADR 0027: kein zweites Ereignis für das Ende). Tabelle und Kriterien 1 bis 4 sind angepasst. Frage 6 aus [agent-harness/03](../../agent-harness/issues/03-gemeinsame-laufereignisse.md) (`unknown`, `limit`, `origin` in architecture/128) wird entschieden, wenn 128 gebaut wird. Hinweis: `session.run-finished` kennt heute `interrupted` statt `stopped`/`cancelled` und hat weder `run` noch `reason`; welche Wörter dazukommen, klärt der Bau.
- 2026-12-23, Entscheidung des Nutzers: zurückgestellt. Das meiste gibt es schon in `main` (`session.run-finished`, die Statusereignisse). Weiter geht es, wenn jemand die Laufkennung, den Wartegrund oder den Entscheid braucht.
  - **Geändert:** `reason` und `limit` an `session.run-finished` sind gestrichen. Sie widersprachen [session-ereignisse](../../session-ereignisse/spec.md) vom 18. Dezember: Das Ereignis trägt nur das Ergebnis und Kennungen (Q6, Q9), den Grund liest man aus `lastRun` (Q15). Die Kriterien 1, 3 und 4 sind angepasst.
  - **Name, Vorschlag, nicht entschieden:** Die [Minimap-Agenten](../../agents-actors-and-personas/specs/minimap-agenten.md) sehen `agent.*` und `agent.run-started`, `agent.run-waiting`, `agent.run-ended` für ihre eigenen Läufe vor. Turns nativer Sessions brauchen dann einen anderen Namen, etwa `session.run-started`, `session.run-waiting` und `session.run-resumed`, passend zu `session.run-finished`. Das änderte die Entscheidung vom 19. Dezember (`agent.run-*`) und ist vor dem Bau zu bestätigen.
  - architecture/123, 125 und 128 sind im Code gebaut, ihre Tickets aber noch nicht geschlossen.

# 55: Läufe nativer Sessions als Ereignisse (`agent.run-*`)

**What to build:** Jeder Turn einer nativen Session meldet Beginn, Warten, Fortsetzen und Ende als typisierte Ereignisse `agent.run-*` an den gemeinsamen Ereigniskatalog, ohne die Journale der Bereiche zu ersetzen.

**Type:** task

**Blocked by:** architecture/123, architecture/125, architecture/128

**Status:** needs-triage

[agent-harness/03](../../agent-harness/issues/03-gemeinsame-laufereignisse.md) · [Ergebnis, Abschnitt 3](../../agent-harness/research/laufereignisse/ergebnis.md#3-vorschlag-ereignisse-eines-agentenlaufs) · ADR 0027 (Ereignisse als typisierter Strom mit Journal) · ADR 0033

Entscheidung des Nutzers am 2026-12-19: Der Bereichsname der Agentenläufe ist neutral `agent.run-*`, nicht `native.run-*`. Ein Agentenlauf ist ein Turn einer nativen Session (Ebene N, eine `runId`). Auf Ebene T sieht Minimap keine Turns; dort gelten weiter `session.status-changed` und `session.ended`.

## Ereignisse

| Anlass | Ereignis | Nutzlast |
|---|---|---|
| Start | `agent.run-started` | `environment`, `sessionId`, `run`, `provider`, `origin`, `source` (kann fehlen) |
| Rückfrage, Freigabe, Grenze | `agent.run-waiting` | `run`, `sessionId`, `for` (`human`, `limit`, …), bei `human` `ask` und `request` |
| Antwort oder Entscheid | `agent.run-resumed` | `run`, `request`, `decision` (`approve`, `deny`, `reply`, `unknown`) |
| Ende | `agent.run-ended` | `run`, `sessionId`, `outcome` (`completed`, `failed`, `stopped`, `cancelled`, `unknown`), `reason` nur bei `failed` |

- Eine erreichte Grenze hat **kein eigenes Ereignis**: `agent.run-waiting` mit `for: 'limit'` oder `agent.run-ended` mit `outcome: 'stopped'`, beide mit dem Feld `limit`.
- Die Schemaversion ist **1** und steht im Manifest und in `list_events`, nicht in jeder Nutzlast. Leser ignorieren unbekannte Felder.
- Das Ende einer Verbindung mitten im Lauf (`closed`, `connection-lost`) meldet `outcome: 'unknown'`; ein Ergebnis wird nie erfunden.

## Abnahmekriterien

- [ ] `agent.run-started`, `agent.run-waiting`, `agent.run-resumed` und `agent.run-ended` stehen im Katalog (Schemas mit Valibot, eine Datei je Ereignis nach `ORIGINS`), mit den Feldern der Tabelle und Wörtern in beiden Sprachkatalogen, wo sie angezeigt werden.
  - Prüfung: standard · Unit-Test der Schemas, auch mit unbekannten Feldern · manual
- [ ] Der native Zustand meldet die Ereignisse an den Stellen `started`, `requested`, `resolved` und `completed`/`interrupted`/`failed`/`closed`; ein Turn meldet jedes Ereignis höchstens einmal (ADR 0027). Es gibt kein Ereignis je Werkzeug, Textstück oder Kontextstand.
  - Prüfung: review · Test mit Fake-Anbieter: eine Folge je Ausgang, keine Doppelmeldung · manual
- [ ] Eine Grenze erscheint nur als `for: 'limit'` oder `outcome: 'stopped'` mit dem Feld `limit`; es gibt kein Ereignis `limit.reached`.
  - Prüfung: review · Test: Grenzfall liefert genau ein Ereignis mit `limit` · manual
- [ ] Ein Ende ohne beobachtetes Ergebnis meldet `outcome: 'unknown'`. Eine erschöpfte Quote des Anbieters endet als `failed` mit `reason: 'rate-limited'`.
  - Prüfung: standard · Unit-Test je Ausgang · manual
- [ ] Die Schemaversion 1 steht im Manifest und in `list_events`, nicht in der Nutzlast; die Leseregel steht in `docs/ereignisse.md`. Ein neues Wort in einer bestehenden Pickliste ist in `docs/breaking-changes.md` vermerkt.
  - Prüfung: standard · Dokumentenvergleich und Test von `list_events` · manual
- [ ] Wo eine native Session auch als Hintergrund-Session in `claude agents` erscheint, ist festgehalten oder ausgeschlossen, dass `session.status-changed` und `agent.run-waiting` dasselbe doppelt melden (`session.*` meldet den Status, `agent.run-*` den Grund im Lauf).
  - Prüfung: review · Vermerk im Ticket und Test · manual

## Comments

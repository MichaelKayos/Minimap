---
stage: verify
---

# 43: Status aus `state` und `waitingFor` von `claude agents --json`

**What to build:** Minimap liest aus `claude agents --json` auch `state` und `waitingFor`. So bekommen Hintergrund-Sessions ohne Prozess einen Status, eine `/loop`-Session, die wartet, gilt als *läuft*, und bei *braucht dich* steht im Tooltip, worauf die Session wartet.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `parseAgents` übernimmt `state` und `waitingFor`; Unit-Test gegen eine Aufnahme mit Claude Code 2.1.337 (`samples/2.1.337/`).
- [x] Status nach der Tabelle unten; ohne `state` (interaktive Sessions) bleibt alles wie bisher. Tabellentests in `activity.test.ts`.
- [x] Ein geänderter Grund gilt als Änderung und erreicht die Oberfläche.
- [x] Bei *braucht dich* nennen Tooltip und `aria-label` im Session-Baum und der Tooltip am Status der Kachel den Grund, auf Deutsch und Englisch; unbekannte Gründe in den Worten der CLI.

## Entscheidungen

| `status` | `state` | Status |
|---|---|---|
| `waiting` | beliebig | *braucht dich*, mit Grund |
| `busy` | beliebig | *läuft* |
| fehlt oder `idle` | `blocked` | *braucht dich*, mit Grund |
| fehlt oder `idle` | `working` | *läuft* (`/loop` wartet, oder die Session startet noch) |
| fehlt | `done` | *frei* |
| `idle` | `done` oder fehlt | nach 5 s am Stück *frei*, wie bisher |
| fehlt | `stopped`, `failed`, unbekannt | kein Status, wie bisher |

- Gründe: `permission prompt` → „wartet auf deine Erlaubnis“ (Wort aus dem Glossar), `input needed` → „wartet auf deine Eingabe“, andere: „wartet auf: …“.
- Die Abfrage alle 2 s bleibt ohne `--all` (Begründung in `whereabouts`). Darum erscheinen mit `claude stop` gestoppte Sessions (`state: stopped`) weiter nicht.
- Kein neues Wort im Glossar: `failed` bleibt ohne Status.

## Comments

- Herkunft: Empfehlung E1 in [`research/agent-sdk-integration.md`](../research/agent-sdk-integration.md).
- Aufgenommen mit echtem `claude` 2.1.337 und zwei kurzen Hintergrund-Sessions (Haiku): beim Start `state: working` ohne `status`, dann `busy`/`working`, dann `waiting`/`blocked` mit `waitingFor: "permission prompt"`; eine fertige mit `idle`/`done`; nach `claude stop` nur mit `--all` und `state: stopped`. Die Sessions sind danach entfernt.
- Nicht beobachtet: eine Session, die der Supervisor nach langer Zeit ohne Zuschauer stoppt (laut Doku behält sie `state`, verliert aber `status`), und `input needed`. Beides folgt der Tabelle, ist aber nur durch Tests mit erfundenen Einträgen gedeckt.

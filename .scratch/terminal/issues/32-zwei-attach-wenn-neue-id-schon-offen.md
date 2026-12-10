# 32: Nach `/clear` laufen kurz zwei `claude attach`, wenn die neue ID schon offen ist

**What to build:** Auch wenn die neue ID nach `/clear` schon als eigene Kachel offen ist, läuft zu keinem Zeitpunkt mehr als ein `claude attach` je Job.

**Type:** bug

**Blocked by:** –

**Status:** ready-for-agent

Folgeticket aus [terminal/28](28-nach-clear-bleibt-altes-anhaengen.md) (Politur Paket 1.6) und dem Spec-Review der Welle 1.

## Was passiert

terminal/28 lässt das alte `attach` enden, sobald die Kachel abgebaut wird (`terminal.detach` mit `movedTo`), und `endingOf` hält das Anhängen der neuen ID an. Ist die neue ID aber schon vor dem Wechsel als eigene Kachel offen, laufen kurz zwei `attach` für denselben Job (steht in `src/main/terminal/CLAUDE.md`). Das widerspricht der Regel „nie zwei Prozesse in eine Session“. Außerdem hängt die Reihenfolge (Ende des alten vor dem neuen Spawn) daran, dass `terminal.detach` vor dem `attach` der neuen ID im Hauptprozess ankommt; ein Test dafür fehlt.

## Entwurf

Der Hauptprozess erkennt den Wechsel selbst (`clearedFrom` in `src/main/sessions/activity.ts`) und meldet ihn dem Lebenszyklus, statt auf die Oberfläche zu warten. Dann kann `next` das alte `attach` beenden, bevor das neue startet, unabhängig von der Reihenfolge der IPC-Nachrichten.

## Abnahmekriterien

- [ ] Ein Fall in `fixtures/terminal-lifecycle/cases.json`: Die neue ID ist schon offen, dann kommt der Wechsel; zu keinem Zeitpunkt sind zwei Terminals desselben Jobs angehängt.
- [ ] Ein Test hält fest, dass die Reihenfolge von `terminal.detach` und `terminal.attach` keine Rolle spielt.
- [ ] `src/main/terminal/CLAUDE.md` nennt die Lücke nicht mehr.

## Comments

- 2026-12-10, angelegt aus dem Spec-Review der Welle 1 (Politur).
- 2026-12-10, in den Plan Politur aufgenommen als Paket 5.12 (Welle 5), Modell `opus`; triagiert: ready-for-agent.

---
stage: verify
---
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

- [x] Ein Fall in `fixtures/terminal-lifecycle/cases.json`: Die neue ID ist schon offen, dann kommt der Wechsel; zu keinem Zeitpunkt sind zwei Terminals desselben Jobs angehängt.
- [x] Ein Test hält fest, dass die Reihenfolge von `terminal.detach` und `terminal.attach` keine Rolle spielt.
- [x] `src/main/terminal/CLAUDE.md` nennt die Lücke nicht mehr.

## Comments

- 2026-12-10, angelegt aus dem Spec-Review der Welle 1 (Politur).
- 2026-12-10, in den Plan Politur aufgenommen als Paket 5.12 (Welle 5), Modell `opus`; triagiert: ready-for-agent.
- 2026-12-10, umgesetzt (Branch `pol/terminal-32`, Paket 5.12), Kriterien offen für die Prüfung.
  - **Nachgestellt** (Hauptprozess mit Attrappen, ohne echtes `claude`; das Verhalten von Claude Code selbst ist in terminal/28 mit 2.1.341 belegt): `watchActivity` und `createTerminals` zusammen, Fenster hängt `alt` an (`claude attach aaaaaaaa`), die Abfrage listet danach denselben Job unter `neu`. Der Hauptprozess wusste den Wechsel (`clearedFrom(neu) = alt`), trotzdem startete das Anhängen von `neu` (Kachel schon offen, Abbau der alten noch nicht da) ein zweites `attach`: `laufende claude attach: [ [], [] ]`, `expected … to have a length of 1 but got 2`. Mit dem Fix im selben Aufbau: Das alte bekommt `hangup`, das neue startet erst nach dessen Ende, danach läuft eines. Die Nachstellung war ein Wegwerftest und ist nicht im Commit.
  - **Roter Test:** Neuer Fall in `fixtures/terminal-lifecycle/cases.json` („nach /clear, die neue ID ist schon offen …“): Vor dem Fix `TypeError: handle is not a function` (Ereignis `cleared` fehlte), `Tests 1 failed | 25 passed (26)`; danach 26 grün.
  - **Änderung:** Neues Ereignis `cleared` (`sessionId`, `movedTo`) im Lebenszyklus (`terminal-lifecycle.ts`), gleiche Behandlung wie `detach` mit `movedTo`, nur ohne Prüfung des Fensters. `watchActivity` meldet über einen neuen Rückruf `onCleared` den Wechsel in der Abfrage, die ihn sieht (in `noteCleared`), also bevor ein Fenster die neue ID kennt; `sessions.ts` reicht ihn als `sessionCleared` an `terminals.clearedTerminal` (Zusammenbau in `compose.ts`). Damit endet das alte `attach` sofort, und `endingOf` hält jedes Anhängen der neuen ID bis zu seinem Ende an, auch das einer schon offenen Kachel. Die spätere Meldung `terminal.detach` mit `movedTo` findet nichts mehr und ändert nichts. Der Fall mit `knownGap: terminal/32` in `fixtures/session-access/cases.json` ist umgeschrieben (Anhängen der neuen ID läuft, dann `cleared`, dann Prüfung, Abbau, Ende, Start) und gilt jetzt als normaler Fall; die Liste der Lücken ist leer. `src/main/terminal/CLAUDE.md` beschreibt den Weg statt der Lücke.
  - **Entscheidung, offen benannt:** Das alte `attach` endet schon, wenn der Hauptprozess den Wechsel sieht, nicht erst, wenn das neue starten will. Bis die Sessionliste ankommt und die Kachel umzieht (Push nach höchstens 250 ms), zeigt die alte Kachel keine Ausgabe mehr; ein Ende meldet sie nicht. Vorher geschah dasselbe nur ein paar Millisekunden später (die Kachel zieht um und hängt neu an). Die Alternative (erst beim Anhängen der neuen ID beenden) hätte `session-access.ts` wachsen lassen, das schon über der Grenze von `max-lines` liegt.
  - **Prüfungen:** Reihenfolge von `terminal.detach` und `terminal.attach`: neuer Test in `tests/unit/shared/sessions/session-access.test.ts`, die Meldung der Kachel an jeder der 5 Stellen zwischen Wechsel, Anhängen und Prüfung; der Ablauf spielt den Hauptprozess nach (`ready` startet sofort, ein gebetener Prozess endet zuletzt) und zählt die zugleich laufenden `claude attach`: immer höchstens 1, Ende jeweils nur `neu`. Gegenprobe mit `cleared` ohne Wirkung: der Fall „nach 4 weiteren Ereignissen“ (Abbau nach dem Start des neuen) scheitert mit `expected 2 to be 1`, ebenso der neue Fall der Zugangs-Tabelle. Dazu ein Test in `activity.test.ts`: Der Wechsel wird einmal gemeldet, in der Abfrage, die ihn sieht. `npm run typecheck` grün, `npm run check:fast` grün (16 Dateien, 248 Tests), gezielt `tests/unit/shared`, `tests/unit/main/{terminal,sessions,app,ipc}` (zusammen 86 + 43 Dateien grün), `npm run lint` (0 Fehler, 32 Warnungen), `npm run quality:change -- --base feature/fundament` (Exit 0; gemeldet nur Geerbtes: Dublette `attach`/`resize` in `terminal-lifecycle.ts`, CRAP geschätzt bei `activityOf`, beide unverändert), `npm run format`.
  - **Zahlen:** Codezeilen nach `max-lines` (ohne Leerzeilen und Kommentare): `terminal-lifecycle.ts` 415 → 415 (schon über 400, nicht gewachsen; ausgeglichen in `attachStarting` mit `same`), `terminals.ts` 285 → 288, `activity.ts` 238 → 240, `sessions.ts` 287 → 290, `compose.ts` 287 → 288, Tests `session-access.test.ts` 59 → 114, `activity.test.ts` 318 → 329. Warnungen `max-lines` in den berührten Dateien: 1 vorher, 1 nachher (`terminal-lifecycle.ts`).
  - **Nicht geprüft:** Mit echter App und echtem `claude` von Hand (Kachel der neuen ID offen, dann `/clear`); kein `npm run check`, keine E2E (laut Auftrag). Nicht abgedeckt: Ein Anhängen der alten ID, dessen PTY erst nach dem Wechsel startet, wird von `cleared` nicht erfasst (es war beim Wechsel noch nicht angehängt); der Abbau der Kachel mit `movedTo` beendet es wie bisher.
- 2026-12-10, Koordinator, Abschluss Welle 5: alle Kriterien erfüllt. Verhaltensänderung (alte Kachel bis ~250 ms ohne Ausgabe) und die verbleibende Lücke (PTY der alten ID startet erst nach dem Wechsel) stehen oben unter Comments. In die Prüfspalte.

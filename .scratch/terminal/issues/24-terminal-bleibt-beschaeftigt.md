---
stage: verify
---

# 24: Ein Terminal bleibt „beschäftigt“, wenn der Prozess das harte Beenden überlebt

**What to build:** Überlebt ein Prozess das harte Beenden, bleibt der Zustand `ending` für immer stehen, und `closeTerminal` meldet bis zum Neustart der App `busy`. Dazu zwei Nachbarn: Ein neues Anhängen läuft neben einem endenden `claude attach`, und ein Zeitgeber kann nach dem Trennen zurückgehaltene Shell-Ausgabe zeigen.

**Type:** bug

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 3.6. Plan: [Fundament](../../technik/specs/fundament.md), Welle 0.

## Was passiert

Überlebt ein Prozess das harte Beenden, bleibt der Zustand `ending` für immer stehen, und `closeTerminal` meldet bis zum Neustart der App `busy`. Dazu zwei Nachbarn: Ein neues Anhängen läuft neben einem endenden `claude attach`, und ein Zeitgeber kann nach dem Trennen zurückgehaltene Shell-Ausgabe zeigen.

## Was passieren sollte

`ending` endet nach einer Grenze auch ohne Ende-Meldung; ein Anhängen während des Endens wartet oder wird abgelehnt; nach dem Trennen kommt keine alte Ausgabe mehr.

## Entwurf

- `src/main/terminals.ts:234-237,255-258`: `ending` wird nur beim Ende-Ereignis gelöscht; `:280` wirft dann `busy`.
- `attachTerminal` (`:89-95`) beachtet `ending` nicht. Regel festlegen und testen: warten, bis das alte Terminal geendet hat.
- `showAllTimeout` wird nur beim Ende gelöscht (`:122`), nicht in `detach`.
- Nach dem harten Beenden eine letzte Grenze (Vorschlag 5 s), dann gilt das Terminal als verloren, mit einer Zeile im Protokoll.

## Abnahmekriterien

- [x] Je ein Test stellt die drei Fälle nach und läuft nach der Behebung durch (Fake-PTY, das auf `force` nicht endet; Anhängen während `ending`; Zeitgeber nach `detach`).
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 3.6.
- 2026-12-08, umgesetzt in `src/main/terminals.ts`: Nach `force` gilt das Terminal nach 5 s (`LOST_AFTER_MS`) als verloren, `ending` wird geleert, eine Zeile `Terminal verloren` geht ins Protokoll; `closeTerminal` meldet weiter nach 1 s `busy`, danach nicht mehr. `detach` hält den `showAllTimeout` an.
- Abweichung vom Entwurf: `attachTerminal` bleibt synchron und wirft `busy`, solange `ending` läuft. Das Warten übernimmt die Route (`terminalsEnded` vor `attachTerminal`, `src/main/ipc/routes/terminal.ts`). Der bestehende Test „startet die PTY mit der Größe“ lässt das erste Terminal nun enden, bevor er neu anhängt; der Mock der Route kennt `terminalsEnded`.
- Die drei Tests sind vor der Behebung rot gelaufen (src zurückgestellt) und danach grün. Nur gegen die Fake-PTY geprüft, nicht mit echtem `claude attach`.
- `npm run check` grün (fallow meldet nur, laut Ausgabe nicht scheiternd).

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

- [ ] Je ein Test stellt die drei Fälle nach und läuft nach der Behebung durch (Fake-PTY, das auf `force` nicht endet; Anhängen während `ending`; Zeitgeber nach `detach`).
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 3.6.

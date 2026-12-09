# 163: Ein Abbau: Beenden und `dispose` aus einer Liste

**What to build:** Ein Abbau: Beenden und `dispose` aus einer Liste.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 1.2. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 3.2. **Was:** Eine Liste von Ressourcen im Zusammenbau; eine Ressource darf ein asynchrones `shutdown()` nennen. Die Schritte des Beendens entstehen aus der Liste und enden mit `dispose()`. `disposeAll` fängt je Eintrag und protokolliert. Die Reihenfolge stimmt: erst die Bereiche der Fenster, dann der PTY-Port. `Disposable` hat eine Definition statt drei; `disposeAll` zieht aus `ipc/routes/`.

## Abnahmekriterien

- [ ] Ein Test: Wirft ein `dispose`, laufen die übrigen und der Fehler steht im Protokoll.
- [ ] Ein Test mit falscher Hülle: Nach dem Beenden ist jede Ressource freigegeben, die `own()` bekommen hat, in der genannten Reihenfolge.
- [ ] `quit-flow.ts` nennt keine einzelnen Schritte der App mehr; ein neuer Dienst braucht nur `own()`.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.

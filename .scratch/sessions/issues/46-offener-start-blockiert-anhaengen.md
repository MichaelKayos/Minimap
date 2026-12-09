# 46: Ein offener Start in einem Fenster blockiert das Anhängen in allen anderen

**What to build:** Ein offener Start in einem Fenster blockiert das Anhängen in allen anderen.

**Type:** bug

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 1.4. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Was passiert

Ein offener Start in einem Fenster blockiert das Anhängen in allen anderen. Belege im Review, Abschnitt laut Bezug unten.

## Entwurf

Bezug: Review 3.4. **Was:** `mayAttach` wartet nur auf Starts, die noch keine ID zum Anhängen haben, und nur auf Starts in der Umgebung des fragenden Fensters.

## Abnahmekriterien

- [ ] Ein Test: Ein Start in Fenster A wartet auf den Nutzer; Fenster B hängt eine andere Session ohne Verzögerung an. Scheitert vorher.
- [ ] Ein Test hält die Regel fest, für die das Warten da ist (dieselbe Umgebung, Start noch ohne ID).

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.
- 2026-12-09, umgesetzt (noch nicht abgehakt). Grund des Wartens: Erst wenn ein Start in derselben Umgebung durch ist, steht fest, welche Session neu ist und wem sie gehört (Reservierung in `startNewSession`); sonst könnte ein anderes Fenster dieser Umgebung sie vorher anhängen. Diese Regel bleibt. Roter Test vorher: „ein Start in Fenster A hält das Anhängen in Fenster B einer anderen Umgebung nicht auf“ scheiterte (`mayAttach` wartete auf den offenen Start, 50-ms-Frist). Änderung: `pending` merkt die Umgebung des Starts; `mayAttach(sessionId, asking, environmentPath?)` wartet nur auf Starts derselben Umgebung (ohne bekannte Umgebung des Fragenden auf alle, wie bisher); `attach` in `ipc/routes/terminal.ts` reicht den Pfad der Umgebung. Festgehalten: ein Start in derselben Umgebung hält B auf, danach gehört die Session A (B bekommt `false`, A die kurze ID). Falle in `src/main/sessions/CLAUDE.md` angepasst. Offen: Ein Start in derselben Umgebung, der im Start-Terminal auf den Nutzer wartet, blockiert das Anhängen dort weiterhin (Regel); der Entwurfssatz „nur Starts ohne ID“ ist nicht umgesetzt, weil ein Start ohne ID gerade der wartende ist. Geprüft: gezielte Tests `tests/unit/main/sessions` und `ipc` grün, `check:fast`, `quality:change` gegen `feature/fundament` ohne neuen Befund.
- 2026-12-09, Nachtrag zur Einschränkung „Start mit bekannter ID“: keine Codeänderung. `pending` kennt vor dem Abschluss nur die kurze ID (`attachId`, nach `claude --bg`), und erst danach fragt `start` die volle Session-ID ab (`sessionIdOf` nach `claude agents`, unter Windows `startedSessionId`). `mayAttach` bekommt die volle ID; ob sie zu einem offenen Start gehört, steht erst mit dessen Abschluss fest. Ein Abgleich der kurzen mit der vollen ID (Präfix) ist nicht zugesichert (die Tests nutzen `e122b841` zu `volle-id`; `claude agents` ist die Quelle). Eine Einschränkung würde die Regel „nie zwei Prozesse in eine Session“ gefährden, darum wartet `mayAttach` in derselben Umgebung weiter auf jeden offenen Start. Das Fenster ist kurz (nur `discovering`); lang dauert nur das Warten auf den Nutzer im Start-Terminal, und das ist ohnehin ein Start ohne ID.

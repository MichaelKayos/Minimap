---
stage: verify
---

# 46: Ein offener Start in einem Fenster blockiert das Anhängen in allen anderen

**What to build:** Ein offener Start in einem Fenster blockiert das Anhängen in allen anderen.

**Type:** bug

**Blocked by:** –

**Status:** resolved

Plan: [Politur](../../architecture/specs/politur.md), Paket 1.4. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Was passiert

Ein offener Start in einem Fenster blockiert das Anhängen in allen anderen. Belege im Review, Abschnitt laut Bezug unten.

## Entwurf

Bezug: Review 3.4. **Was:** `mayAttach` wartet nur auf Starts, die noch keine ID zum Anhängen haben, und nur auf Starts in der Umgebung des fragenden Fensters.

## Abnahmekriterien

- [x] Ein Test: Ein Start in Fenster A wartet auf den Nutzer; Fenster B hängt eine andere Session ohne Verzögerung an. Scheitert vorher.
- [x] Ein Test hält die Regel fest, für die das Warten da ist (dieselbe Umgebung, Start noch ohne ID).

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.
- 2026-12-09, umgesetzt (noch nicht abgehakt). Grund des Wartens: Erst wenn ein Start in derselben Umgebung durch ist, steht fest, welche Session neu ist und wem sie gehört (Reservierung in `startNewSession`); sonst könnte ein anderes Fenster dieser Umgebung sie vorher anhängen. Diese Regel bleibt. Roter Test vorher: „ein Start in Fenster A hält das Anhängen in Fenster B einer anderen Umgebung nicht auf“ scheiterte (`mayAttach` wartete auf den offenen Start, 50-ms-Frist). Änderung: `pending` merkt die Umgebung des Starts; `mayAttach(sessionId, asking, environmentPath?)` wartet nur auf Starts derselben Umgebung (ohne bekannte Umgebung des Fragenden auf alle, wie bisher); `attach` in `ipc/routes/terminal.ts` reicht den Pfad der Umgebung. Festgehalten: ein Start in derselben Umgebung hält B auf, danach gehört die Session A (B bekommt `false`, A die kurze ID). Falle in `src/main/sessions/CLAUDE.md` angepasst. Offen: Ein Start in derselben Umgebung, der im Start-Terminal auf den Nutzer wartet, blockiert das Anhängen dort weiterhin (Regel); der Entwurfssatz „nur Starts ohne ID“ ist nicht umgesetzt, weil ein Start ohne ID gerade der wartende ist. Geprüft: gezielte Tests `tests/unit/main/sessions` und `ipc` grün, `check:fast`, `quality:change` gegen `feature/fundament` ohne neuen Befund.
- 2026-12-09, Nachtrag zur Einschränkung „Start mit bekannter ID“: keine Codeänderung. `pending` kennt vor dem Abschluss nur die kurze ID (`attachId`, nach `claude --bg`), und erst danach fragt `start` die volle Session-ID ab (`sessionIdOf` nach `claude agents`, unter Windows `startedSessionId`). `mayAttach` bekommt die volle ID; ob sie zu einem offenen Start gehört, steht erst mit dessen Abschluss fest. Ein Abgleich der kurzen mit der vollen ID (Präfix) ist nicht zugesichert (die Tests nutzen `e122b841` zu `volle-id`; `claude agents` ist die Quelle). Eine Einschränkung würde die Regel „nie zwei Prozesse in eine Session“ gefährden, darum wartet `mayAttach` in derselben Umgebung weiter auf jeden offenen Start. Das Fenster ist kurz (nur `discovering`); lang dauert nur das Warten auf den Nutzer im Start-Terminal, und das ist ohnehin ein Start ohne ID.
- 2026-12-10, Nacharbeit aus dem Spec-Review der Welle 1 (Sicherheit). `mayAttach` verglich die Umgebung des Starts exakt (`===`) mit der des Fragenden. Zu einer Umgebung gehört eine Session aber nach `cwdMatches` (mit Unterordnern, NFC, unter macOS A bis Z ohne Schreibung): Eine Session aus einem Start in `/a/b` gehört auch zu `/a`. Ein Fenster auf `/a` wartete nicht und hätte sie vor der Reservierung anhängen können (falscher Besitz). Jetzt wartet es, wenn einer der beiden Pfade den anderen enthält, nach `cwdMatches` in beide Richtungen (`mayShareSessions`); `pending` merkt dazu die Pfadregeln des Starts (`pathPlatformFor(platform.id)`). Roter Test vorher: „ein Start in einem Unter- bzw. Oberordner der Umgebung des Fragenden hält das Anhängen auf“ (beide scheiterten: `{ attachId: undefined }` statt Warten). Der bisherige Test „andere Umgebung“ nahm den Elternordner als Umgebung B, also gerade den falschen Fall; er nimmt jetzt eine Geschwisterumgebung (`../ipc`) und bleibt grün. Falle in `src/main/sessions/CLAUDE.md` angepasst. Geprüft: `tests/unit/main/sessions/new-session.test.ts`, `tests/unit/main/ipc/routes/terminal.test.ts`, `typecheck`, `lint`, `quality:change` gegen `feature/fundament`.
- 2026-12-10, Abschluss Welle 1: `npm run check` grün (488 Testdateien, 5431 Tests), `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` ohne neuen Befund, `npm run test:e2e` grün (alle vier Stufen), CI auf PR 20 (Stand `82069c59`) grün unter Windows und macOS ([Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48430841464), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48430841478); unter macOS im zweiten Lauf, der erste scheiterte am Wackelfall aus terminal/31). Alle Kriterien abgehakt, in die Prüfspalte.
- 2026-12-10, Nachprüfung unter Windows: Eine Geschwisterumgebung kann sofort anhängen, während ein Start auf Eingabe wartet. In derselben Umgebung sowie in Ober- und Unterordnern bleibt die Reservierung geschützt. Die gezielten Session- und IPC-Tests waren grün.

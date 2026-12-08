# 127: Vertrag aufräumen: alle Ereignisse in einer Liste, einheitliche Arten

**What to build:** Drei Ereignisse leben außerhalb von `contract` und sind an vier Stellen Sonderfälle; `showMenu` ist einmal Anfrage und zweimal Nachricht.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.4. Plan: [Fundament](../specs/fundament.md), Welle 3.

## Entwurf

- `terminal.ts:46,49` (`terminalData`, `terminalReadScreen`) und `app.ts:113` (`leaveRequested`) in die aufzählbare Liste des Vertrags; die Sonderfälle in `client.ts`, `fake-api.ts:99-107` und in den Tests zu Kanalnamen und Handlern (`channels.test.ts:5`, `coverage.test.ts`) entfallen.
- `explorer.showMenu` ist eine Anfrage (`explorer.ts:30`), `sessions.showMenu` und `app.showMenu` sind Nachrichten: eine Art für alle drei.
- Regel in den Kopfkommentar von `define.ts`: Anfrage, wenn die Oberfläche das Ergebnis zeigt oder darauf wartet; Nachricht nur, wenn ein Scheitern für den Nutzer folgenlos ist.

## Abnahmekriterien

- [ ] Jeder Kanal steht in `contract`; der Test zu Kanalnamen hat keine eigene Liste mehr.
- [ ] Die drei `showMenu` haben dieselbe Art.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.4.

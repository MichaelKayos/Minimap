---
stage: verify
---

# 68: Vertrag aufräumen: alle Ereignisse in einer Liste, einheitliche Arten

**Früher:** `technik/127`

**What to build:** Drei Ereignisse leben außerhalb von `contract` und sind an vier Stellen Sonderfälle; `showMenu` ist einmal Anfrage und zweimal Nachricht.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.4. Plan: [Fundament](../specs/fundament.md), Welle 3.

## Entwurf

- `terminal.ts:46,49` (`terminalData`, `terminalReadScreen`) und `app.ts:113` (`leaveRequested`) in die aufzählbare Liste des Vertrags; die Sonderfälle in `client.ts`, `fake-api.ts:99-107` und in den Tests zu Kanalnamen und Handlern (`channels.test.ts:5`, `coverage.test.ts`) entfallen.
- `explorer.showMenu` ist eine Anfrage (`explorer.ts:30`), `sessions.showMenu` und `app.showMenu` sind Nachrichten: eine Art für alle drei.
- Regel in den Kopfkommentar von `define.ts`: Anfrage, wenn die Oberfläche das Ergebnis zeigt oder darauf wartet; Nachricht nur, wenn ein Scheitern für den Nutzer folgenlos ist.

## Abnahmekriterien

- [x] Jeder Kanal steht in `contract`; der Test zu Kanalnamen hat keine eigene Liste mehr.
- [x] Die drei `showMenu` haben dieselbe Art.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.4.
- 2026-12-09, umgesetzt: `terminal.data`, `terminal.readScreen` und `app.leaveRequested` stehen jetzt in `contract`; die Sonderfälle in `client.ts` (`eventChannels`), `fake-api.ts`, `fake-transport.ts`, `contract-manifest.ts`, `channels.test.ts` und `coverage.test.ts` entfallen. `MinimapApi` nimmt die vom Client überschriebenen `onData`, `onReadScreen` und `onLeaveRequested` per `Omit` aus dem abgeleiteten Typ.
- Abweichung vom Entwurf: Die Art der drei `showMenu` ist Nachricht (nicht Anfrage): `explorer.showMenu` wurde von Anfrage zu Nachricht (Ergebnis war `nothing`, die Oberfläche wartete nicht darauf; Route `router.on`, `void` im Aufrufer entfällt). Regel steht im Kopfkommentar von `define.ts`.
- `VITEST_MAX_WORKERS=1 npm run check`: Exit 0 (fallow meldet nur). `npm run quality:change -- --base feature/fundament`: keine Befunde in 17 geänderten Dateien, Exit 0. Nur unter Linux geprüft; E2E nicht gelaufen (Koordinator).

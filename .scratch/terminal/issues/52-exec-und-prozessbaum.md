# 52: `claude` ersetzt die Login-Shell (`exec`); Zusage zum Prozessbaum im Port

**What to build:** `claude` ersetzt die Login-Shell (`exec`); Zusage zum Prozessbaum im Port.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 5.6, Größe S, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 5.2; Review 5.5; terminal/25. **Entschieden am 10. Dezember 2026:** 5.6 liefert `exec` und die Messung mit `test:pty`; die Zusage im Port legt der Mensch danach fest, ohne dass die Welle dafür anhält. **Was:** Die Zeile für die Login-Shell in `adapters/platform/unix.ts` (heute `claudeCommand` ohne `exec`) startet `claude` mit `exec`; damit trifft das harte Beenden `claude`. Die Zusage zum Prozessbaum (oder ihr Fehlen) steht im Port, mit Fall in der Konformität; unter Unix wartet das Beenden auf die Enden. Hängt für die Zusage an der Entscheidung zu `terminal/25` (Frage im Zuschnitt).

## Abnahmekriterien

- [ ] Ein Fall in `fixtures/platform/`; `test:pty` zeigt, dass nach `force` kein Kindprozess bleibt.
- [ ] Die Zusage zum Prozessbaum steht im Port (bleibt offen bis zur Entscheidung zu `terminal/25`).

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 5.

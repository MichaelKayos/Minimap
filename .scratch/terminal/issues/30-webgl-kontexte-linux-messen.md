# 30: WebGL-Kontexte unter Linux mit vielen Sessions messen

**What to build:** WebGL-Kontexte unter Linux mit vielen Sessions messen.

**Type:** research

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 1.12. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 3.7, [ADR 0003](../../../docs/adr/0003-terminals-unter-windows-ohne-webgl.md). **Was:** Mit 20 offenen Sessions unter Linux messen, ob Kacheln ihren Kontext verlieren und die PTY dadurch ihre Größe ändert. Ergebnis als Vorschlag: ein Renderer und eine Größenregel auf allen Systemen, oder der heutige Stand mit Begründung.

## Abnahmekriterien

- [ ] Messwerte und Vorschlag im Ticket; macOS bleibt als Frage für einen Mac offen. Kein Umbau in diesem Ticket.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.

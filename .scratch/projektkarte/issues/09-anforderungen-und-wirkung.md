# 09: Anforderungen, Gates und Wirkung auf der Projektkarte

**What to build:** Die Projektkarte zeigt zu einem Feature seine Anforderungen mit Ticket und Beleg, den Stand der Gates und das Urteil zur Wirkung, gelesen aus dem Plan.

**Type:** task

**Status:** needs-triage

Herkunft: [Wertstrom](../../../docs/wertstrom/luecken.md) · Lücke 8 · Format: `docs/wertstrom/artefakte.md`, Leser: `scripts/lib/wertstrom.mjs`

Als Product Manager möchte ich von einer Idee bis zu ihrer Wirkung klicken können, damit ich sehe, was belegt ist und was fehlt.

## Abnahmekriterien

- [ ] Ein Feature mit Plan zeigt je Anforderung Rang, Tickets und belegte Kriterien, jeweils mit Sprung zur Datei.
  - Prüfung: standard · Komponententest · studio
- [ ] Lücken stehen als Wort da, nicht nur als Farbe.
  - Prüfung: standard · Komponententest · studio
- [ ] Pläne ohne Kennungen sehen aus wie heute.
  - Prüfung: standard · Komponententest · manual
- [ ] Die Karte liest nur; sie schreibt nichts in den Plan.
  - Prüfung: review · Codeprüfung · manual

## Comments

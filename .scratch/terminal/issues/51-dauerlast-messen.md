# 51: Dauerlast messen: Ausgabe schneller, als das Terminal malt

**What to build:** Dauerlast messen: Ausgabe schneller, als das Terminal malt.

**Type:** research

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 5.5, Größe S, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 5.1; Review 5.5, 8.1; terminal/21. **Was:** Mit `scripts/measure/` ein Programm, das dauernd ausgibt: Speicher des Hauptprozesses und der Oberfläche, Verzögerung der Eingabe, verworfene Daten. Ergebnis für `terminal/21` und `terminal/20`. Baut nichts.

## Abnahmekriterien

- [ ] Messwerte für eine und für zehn Sessions im Ticket, mit dem Vorschlag: keine Bremse (und der Satz dazu im Port), oder Bestätigung je Stoß mit Obergrenze je PTY.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 5.

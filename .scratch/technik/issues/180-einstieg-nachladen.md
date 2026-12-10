# 180: Einstieg: Ansichten und zweite Sprache nachladen

**What to build:** Einstieg: Ansichten und zweite Sprache nachladen.

**Type:** task

**Blocked by:** [technik/178](178-navigation-an-einer-stelle.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 4.11, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 3.12; Review 6. **Was:** `StartPage` und `EnvironmentView` laden je nach Fenster; die nicht gewählte Sprache lädt beim Umschalten; prüfen, ob die Startseite ohne xterm malen kann. Baut auf dem Register der Ansichten aus 4.3 auf.

## Abnahmekriterien

- [ ] Größe des gebauten Einstiegs vorher (Budget heute 1.804.628 Bytes; im Plan 1.739.793, vom PR-Zweig angehoben) und nachher im Ticket; das Budget ist gesenkt.
- [ ] Die Startzeit aus dem Startbericht ist nicht schlechter (drei Messungen).

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 4. Zahlen auf `1d08ee9e` (nach dem Merge der Felder) nachgezählt, siehe Spalte „Nach Welle 3“ der Messlatte.

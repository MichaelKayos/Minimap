# 50: `useXterm`: ein Aufbau für Kachel und Start-Terminal

**What to build:** useXterm: ein Aufbau für Kachel und Start-Terminal.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 4.6, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 3.6; Review 5.5, 6. **Was:** Ein Composable für Aufbau, Größe, Addons, Kontextverlust und Abbau von xterm, genutzt von `TerminalPane.vue` und `StartTerminal.vue`. Was nur für Claude Code gilt (Bild beruhigt, Schritte, Vortippen), bleibt außerhalb. Bezug zu terminal/31 (WebGL-Kontexte ab 17 Sessions): Der Kontextverlust wird einmal behandelt; die Messung und Entscheidung von terminal/31 bleibt in jenem Ticket.

## Abnahmekriterien

- [ ] Der Aufbau von xterm steht einmal (`new Terminal(` nur im Composable); ein Test deckt Anhängen, Ende und Kontextverlust am Composable.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 4. Zahlen auf `1d08ee9e` (nach dem Merge der Felder) nachgezählt, siehe Spalte „Nach Welle 3“ der Messlatte.

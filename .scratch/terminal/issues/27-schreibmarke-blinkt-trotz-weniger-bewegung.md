# 27: Die Schreibmarke blinkt weiter, wenn „weniger Bewegung“ erst nach dem Öffnen des Terminals eingeschaltet wird

**What to build:** Der E2E-Fall „bewegt mit „weniger Bewegung“ nichts: kein Pulsieren, kein Überblenden, kein drehender Kreis (Feinschliff 21)“ scheitert: Nach dem Umschalten auf „weniger Bewegung“ läuft im Vollbild noch die Blink-Animation der xterm-Schreibmarke.

**Type:** bug

**Status:** needs-triage

## Was passiert

Der E2E-Fall „bewegt mit „weniger Bewegung“ nichts: kein Pulsieren, kein Überblenden, kein drehender Kreis (Feinschliff 21)“ scheitert: Nach dem Umschalten auf „weniger Bewegung“ läuft im Vollbild noch die Blink-Animation der xterm-Schreibmarke.

```
expect(await moving()).toEqual([])   // tests/e2e/minimap.e2e.mjs, im Fall nach „Windows-Terminal 06“
- Array []
+ Array [
+   "blink_block_1@xterm-cursor xterm-cursor-blink xterm-cursor-block",
+ ]
```

Gesehen am 2026-12-09 unter Windows in `npm run test:e2e` (Stand `77803949`, PR 20), in der ganzen Suite und allein (`MINIMAP_E2E_GREP="weniger Bewegung“ nichts" npm run test:e2e`).

## Was passieren sollte

Mit „weniger Bewegung“ blinkt die Schreibmarke nicht, auch in einem Terminal, das schon offen war, als die Einstellung umgeschaltet wurde. Ohne die Einstellung blinkt sie wie in terminal/26 entschieden.

## Schritte zum Nachstellen

1. `MINIMAP_E2E_GREP="weniger Bewegung“ nichts" npm run test:e2e`
2. Der Fall scheitert mit der Animation `blink_block_1` an `.xterm-cursor`.

## Entwurf

- Vermutung, nicht geprüft: `terminalLookFor` in `src/renderer/src/terminal-look.ts` setzt `cursorBlink: !reducedMotion` nur einmal beim Anlegen des Terminals (`TerminalPane.vue`, `StartTerminal.vue`). Der Fall emuliert erst `no-preference`, dann hängen die Terminals an, dann schaltet er auf `reduce`; die Option bleibt `true`. Eingeführt mit terminal/26 (`1db62fe8`, „Schreibmarke blinkt“), vorher blinkte die Marke nie.
- Zuerst nachstellen; die Vermutung bestätigt ein Lauf, in dem `cursorBlink` fest `false` ist.
- Mögliche Behebung: auf `matchMedia('(prefers-reduced-motion: reduce)')` hören und `terminal.options.cursorBlink` in allen offenen Terminals nachziehen.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach (Terminal offen, dann „weniger Bewegung“ an: Marke blinkt nicht mehr) und läuft nach der Behebung durch.
- [ ] Der E2E-Fall „bewegt mit „weniger Bewegung“ nichts …“ läuft durch.
- [ ] `npm run check` grün.

## Comments

- 2026-12-09, angelegt beim Nachprüfen von app-rahmen/34: Der Fall scheiterte dort in der ganzen E2E-Suite und auch allein, unabhängig von der Änderung.

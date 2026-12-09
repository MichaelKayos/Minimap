---
stage: verify
---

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

- [x] Ein Test stellt den Fehler nach (Terminal offen, dann „weniger Bewegung“ an: Marke blinkt nicht mehr) und läuft nach der Behebung durch.
- [x] Der E2E-Fall „bewegt mit „weniger Bewegung“ nichts …“ läuft durch.
- [x] `npm run check` grün.

## Comments

- 2026-12-09, angelegt beim Nachprüfen von app-rahmen/34: Der Fall scheiterte dort in der ganzen E2E-Suite und auch allein, unabhängig von der Änderung.
- 2026-12-09, behoben:
  - **Ursache:** Die Vermutung stimmt. `terminalLookFor` setzt `cursorBlink` nur beim Anlegen des Terminals; xterm.js liest die Option danach nicht neu. Der E2E-Fall hängt die Terminals ohne „weniger Bewegung“ an und schaltet erst danach um; das Terminal der Kachel zieht ins Vollbild um, statt neu angelegt zu werden, und blinkt weiter. Alles andere in der App folgt der Einstellung über `@media` im CSS und damit sofort.
  - **Behebung:** `blinkFollowsMotion` in `src/renderer/src/terminal-look.ts` hört auf `matchMedia('(prefers-reduced-motion: reduce)')` und setzt `terminal.options.cursorBlink` nach, gleicht beim Anmelden an den Stand an und meldet sich mit dem Terminal ab. `TerminalPane.vue` und `StartTerminal.vue` nutzen es; die Attrappe von xterm.js in `StartTerminal.test.ts` hat dafür `options` wie die echte Klasse.
  - **Nachgestellt:** Der E2E-Fall „bewegt mit „weniger Bewegung“ nichts …“ scheiterte vor der Behebung (Stand `489e71c6`, mit `blink_block_1` an `.xterm-cursor`) und läuft jetzt durch (`MINIMAP_E2E_GREP="weniger Bewegung“ nichts" npm run test:e2e`). Die neuen Tests in `terminal-look.test.ts` (Umschalten in beide Richtungen, Anfangsstand, Abmelden) waren vor der Umsetzung rot, weil es die Funktion nicht gab; den Fehler selbst stellt der E2E-Fall nach.
  - `npm run check` grün (456 Testdateien), `npm run quality:change -- --base 489e71c6` ohne neue Befunde.
  - `npm run test:e2e` ganz: zweimal grün in allen Stufen (fake 108, real 4, sprache 1, englisch 1). Ein Lauf davor scheiterte einmal in der Stufe real an „startet eine Session, hängt sich an und gibt Eingaben weiter“ („Die Eingabe kam im nachgebauten claude nicht an.“), bei voller Stufe fake; in den zwei Läufen danach nicht wieder.
  - Nach dem Rebase auf `86a04707` (Merge von feature/fundament): Die dort neue Attrappe von xterm.js in `TerminalPane.test.ts` bekam ebenfalls `options`. `npm run check` grün (470 Testdateien), `quality:change` ohne Befunde, `npm run test:e2e` ganz grün (fake 108, real 4, sprache 1, englisch 1).

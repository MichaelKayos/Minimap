# 31: Unter Linux verlieren Kacheln ab 17 Sessions ihren WebGL-Kontext und ändern die Größe der PTY

**What to build:** Ein Zeichner und eine Größenregel für Kacheln auf allen Systemen, damit kein Verlust eines WebGL-Kontexts die Spaltenzahl einer Session ändert.

**Type:** bug

**Blocked by:** –

**Status:** needs-triage

Folgeticket aus [terminal/30](30-webgl-kontexte-linux-messen.md) (Messung, Politur Paket 1.12).

## Was passiert

Unter Linux hält Chromium höchstens 16 WebGL-Kontexte. Mit 20 Sessions im Raster verlieren die vier ältesten Kacheln ihren Kontext und zeichnen danach im DOM mit breiteren Zellen (7,614 statt 7,0 px). Beim nächsten `fit` bekommen genau diese vier Sessions eine andere Spaltenzahl an die PTY als die übrigen 16 (248 statt 270 bei 2200 × 1400); `claude` zeichnet sie neu. Gemessen unter xvfb (SwiftShader) und mit echter GPU (Intel Iris Xe, Mesa 25.2.8), Zahlen in terminal/30.

## Entwurf

Vorschlag aus terminal/30: Linux zeichnet Kacheln wie Windows im DOM (`terminalDrawingFor`), [ADR 0003](../../../docs/adr/0003-terminals-unter-windows-ohne-webgl.md) wird um Linux erweitert. Alternative (größer, in ADR 0003 schon einmal verworfen): WebGL nur im Vollbild und feste Größe je Kachel. macOS ist ungemessen (Frage für einen Mac).

## Abnahmekriterien

- [ ] Mit 20 Sessions unter Linux bekommt jede PTY dieselbe Spaltenzahl, auch nach einer Änderung der Fenstergröße (E2E-Fall, der auf `onContextLoss` oder die Warnung wartet statt fest zu pausieren).
- [ ] ADR 0003 nennt die Entscheidung für Linux; macOS steht als offene Frage darin.
- [ ] Der Kommentar „bis zum nächsten Vollbild“ bei `onContextLoss` in [`use-xterm.ts`](../../../src/renderer/src/composables/use-xterm.ts) stimmt mit dem Verhalten (in terminal/30 bezweifelt).

## Comments

- 2026-12-10, angelegt aus der Messung in terminal/30 (Politur, Abschluss Welle 1).
- 2026-12-10, wohl auch unter macOS: CI-Lauf 48430841478 (PR 20, Commit `82069c59`, macOS-Runner) scheiterte im E2E-Fall „misst das Raster mit zwanzig Sessions bei 1920 × 1080 und 1200 × 800“ mit `small.shownColumns` 78 statt mindestens 80. Die schmalste Kachel zeigt weniger Spalten. Das passt zu einer Kachel, die nach dem Verlust ihres Kontexts im DOM mit breiteren Zellen zeichnet. Ob der Kontext wirklich verloren ging, zeigt das Protokoll nicht. Davor war derselbe Fall unter macOS mehrfach grün, er wackelt also je nach Zeitpunkt.
- 2026-12-12, Abgleich mit `origin/main` (`324d9e2c`): [`terminalDrawingFor`](../../../src/renderer/src/terminal/terminal-look.ts) aktiviert WebGL weiterhin unter Linux und macOS. Der Kommentar zum Kontextverlust steht seit der Auslagerung in `use-xterm.ts`. Die Messung nach Kontextverlust bleibt offen.

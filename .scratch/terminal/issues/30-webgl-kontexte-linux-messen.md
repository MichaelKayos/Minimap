---
stage: verify
---

# 30: WebGL-Kontexte unter Linux mit vielen Sessions messen

**What to build:** WebGL-Kontexte unter Linux mit vielen Sessions messen.

**Type:** research

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 1.12. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 3.7, [ADR 0003](../../../docs/adr/0003-terminals-unter-windows-ohne-webgl.md). **Was:** Mit 20 offenen Sessions unter Linux messen, ob Kacheln ihren Kontext verlieren und die PTY dadurch ihre Größe ändert. Ergebnis als Vorschlag: ein Renderer und eine Größenregel auf allen Systemen, oder der heutige Stand mit Begründung.

## Abnahmekriterien

- [x] Messwerte und Vorschlag im Ticket; macOS bleibt als Frage für einen Mac offen. Kein Umbau in diesem Ticket.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.
- 2026-12-09, Messung und Vorschlag (nichts umgebaut).

  **Aufbau.** Temporärer Fall in der Stufe fake (aus „behält bei zwanzig Sessions“, `tests/e2e/fake/05-raster-und-terminal.e2e.mjs`, nicht eingecheckt): 20 laufende Sessions mit `claude attach` nach Art von `echt` (`terminal-fixture.cjs` malt „Größe CxR“ aus der PTY neu bei jeder Größenänderung), Raster, Fenster 2560 × 1600. Zähler vorübergehend in `TerminalPane.vue` (Anlegen des `WebglAddon`, `onContextLoss`, Aufrufe von `api.terminal.resize`). Nach dem Anhängen und 4 s Ruhe gemessen, dann das Fenster auf 2200 × 1400 gestellt und 3 s gewartet. Eine Kachel gilt als im DOM, wenn `onContextLoss` kam und der Zeichner abgebaut ist (Zellbreite 7,614 statt 7).

  | Messwert | xvfb (SwiftShader, Vulkan) | `MINIMAP_E2E_DISPLAY=host` (Intel Iris Xe, Mesa 25.2.8, ANGLE/OpenGL 4.6) |
  |---|---|---|
  | WebGL-Kontexte angelegt | 20 | 20 |
  | `onContextLoss` | 4 (Kacheln 1 bis 4, die ältesten) | 4 (dieselben) |
  | Warnung „Too many active WebGL contexts“ | ja | ja |
  | Zellbreite WebGL / DOM nach dem Verlust | 7,0 / 7,614 px | 7,0 / 7,614 px |
  | Spalten je PTY nach dem Anhängen | 127 × 41 in allen 20 | 127 × 41 in allen 20 |
  | Spalten nach Fenster 2200 × 1400 | 16 Kacheln 270, 4 Kacheln 248 (8 % weniger) | wie xvfb |
  | `resize` an die PTY je Session (bei dieser Änderung) | je 1; 4 Sessions mit anderer Breite als der Rest | wie xvfb |
  | Neuzeichnen von `claude` in anderer Breite | 4 Sessions | 4 Sessions |

  Befund: Die Grenze von 16 Kontexten je Fenster gilt unter Linux ebenso, mit Software-GL wie mit echter GPU. Die vier ältesten Kacheln zeichnen danach im DOM. Beim Anhängen bleibt die Spaltenzahl gleich (der Verlust kommt erst nach dem ersten `fit`). Beim nächsten `fit` (Fenstergröße, Teiler, Raster) bekommen genau diese vier Sessions eine andere Spaltenzahl an die PTY als die übrigen 16; ADR 0003 trifft damit auch unter Linux zu. Der Kommentar in `TerminalPane.vue` („bis zum nächsten Vollbild“) stimmt nicht ganz: Auch ein Vollbild-Wechsel legt den Zeichner nicht neu an, solange `webgl` gesetzt ist; geprüft ist das hier nicht. Nicht gemessen: Verlust nach Schlafen/GPU-Reset, Wayland, mehrere Fenster (jedes hat eigene 16).

  **Vorschlag.** Ein Zeichner und eine Größenregel auf allen Systemen, nicht der heutige Stand. Gründe: Unter Linux geht heute dasselbe schief wie unter Windows (ADR 0003), nur seltener sichtbar, weil kaum jemand 17 Kacheln hat; ab der 17. Session bekommen gerade die ältesten, oft die wichtigsten Sessions eine andere Breite und zeichnet `claude` neu. Zwei Wege, in dieser Reihenfolge der Empfehlung:
  1. DOM auch unter Linux (`terminalDrawingFor` wie Windows, Schrift Cascadia Mono bleibt). Kostet langsamere Ausgabe und Fugen bei Blockzeichen, wie in ADR 0003; die Spaltenzahl hängt nur noch an der Fläche. Kleinster Eingriff, ADR um Linux erweitern.
  2. WebGL nur dort, wo es hält: Kachel-Terminals im Raster ohne WebGL (DOM), nur Vollbild mit WebGL; dann nie mehr als wenige Kontexte, aber der Wechsel Kachel zu Vollbild ändert die Zellbreite (verworfen in ADR 0003, Ticket 05). Nur mit einer Größenregel, die nicht an der Zellbreite hängt (feste Spalten- und Zeilenzahl je Kachel statt `fit`), und das wäre ein eigener Umbau.
  Zum Fall „behält bei zwanzig Sessions“ (`05-raster-und-terminal.e2e.mjs`): Er wartet nur 1 s auf verlorene Kontexte und besteht unter Linux deshalb zufällig (der erste Lauf bestand, die Kontexte meldeten sich erst danach). Mit 4 s Wartezeit scheitert er an der Zellbreite (7,614 gegen 7). Das Umbau-Ticket sollte die Wartezeit durch Warten auf die Warnung oder auf `onContextLoss` ersetzen. Ein eigener dauerhafter Fall ist nicht nötig, der vorhandene reicht dann.

  **Offen für einen Mac:** Gleiche Messung mit Menlo und der Apple-GPU (Limit und Verhalten von ANGLE/Metal bei 20 Kontexten; macOS zeichnet heute mit WebGL, Menlo-Zellbreite im DOM gegen WebGL unbekannt).
- 2026-12-10, Abschluss Welle 1: `npm run check` grün (488 Testdateien, 5431 Tests), `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` ohne neuen Befund, `npm run test:e2e` grün (alle vier Stufen), CI auf PR 20 (Stand `82069c59`) grün unter Windows und macOS ([Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48430841464), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48430841478); unter macOS im zweiten Lauf, der erste scheiterte am Wackelfall aus terminal/31). Alle Kriterien abgehakt, in die Prüfspalte.

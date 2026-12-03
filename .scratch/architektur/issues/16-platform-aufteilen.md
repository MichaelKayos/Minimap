# 16: `Platform` aufteilen (Arbeitspaket 2.3)

**What to build:** Das Interface `Platform` hat heute 14 Mitglieder aus fünf Bereichen: Prozesse, Pfade, Fähigkeiten, Texte für die Oberfläche, Tastenkürzel. Die macOS-Umsetzung steht in derselben Datei wie das Interface, unter Linux gilt stillschweigend sie (Befund A3 im [Review](../../../docs/review/review.md)). Daraus wird `HostPlatform` wie in Abschnitt 2.4 des [Plans](../../../docs/review/spec.md) skizziert, mit den Dateien `darwin.ts` und `win32.ts` unter `adapters/platform/`. Texte und Kürzel wandern in Oberfläche und Menü; die Oberfläche bekommt `platform.id` einmal beim Start. `navigator.userAgent` (`FileExplorer.vue`) und die losen Abfragen von `process.platform` (heute in `sessions/index.ts`, `stop-from-window.ts`, `new-session.ts`, `index.ts`, `diagnostics.ts`) entfallen. Bezug: Plan, Phase 2, Arbeitspaket 2.3.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] `process.platform` steht im Hauptprozess nur noch in `adapters/platform/index.ts`
- [ ] Die Oberfläche fragt weder `navigator.userAgent` noch den Hauptprozess nach dem System, sondern nutzt `platform.id` vom Start
- [ ] Ein unbekanntes System bekommt keine stille macOS-Variante, sondern einen klaren Fehler

## Comments

- Das Preload-Skript liest `process.platform` für `window.minimap.host`, weil das Terminal das System schon beim Anlegen kennen muss und die Sandbox kein Warten erlaubt. Diese Stelle bleibt; die Lint-Regel `no-restricted-properties` braucht dafür eine Ausnahme für `src/preload/`.
- `NewSessionForm.shortcutModifier` und `menuShortcut` sind Kürzel aus dem Hauptprozess für die Oberfläche; sie gehen mit diesem Ticket in die Oberfläche.

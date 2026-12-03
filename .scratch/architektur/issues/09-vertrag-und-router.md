# 09: Vertrag und Router (Arbeitspaket 1.1)

**What to build:** `shared/contract/` mit `request`, `message` und `event`. `ipc/router.ts` prüft bei jeder Anfrage den Absender (Hauptrahmen eines Fensters der App) und die Eingabe. Das Preload-Skript leitet `window.minimap` aus dem Vertrag ab. Heute braucht ein Kanal vier handgepflegte Stellen, und die Typen sind im Hauptprozess nur behauptet (Befund B1 im [Review](../../../docs/review/review.md)). Skizze der Interfaces: Abschnitt 2.4 im [Plan](../../../docs/review/spec.md). Bezug: Plan, Phase 1, Arbeitspaket 1.1.

**Blocked by:** Phase 0 ([01](01-terminal-farben-unter-windows.md) bis [08](08-strengere-compiler-schalter.md)); Entscheidung E-1 (kleine Schema-Bibliothek oder eigene Prüf-Funktionen), festzuhalten als ADR unter `docs/adr/`

**Status:** needs-info

- [ ] Entscheidung E-1 ist gefallen und steht als ADR unter `docs/adr/`
- [ ] Ein Bereich (Vorschlag: Umgebungen) läuft über den Vertrag
- [ ] Ein Test schickt eine falsch geformte Eingabe und bekommt einen Fehler, ohne dass der Handler läuft

## Comments

- `needs-info`, bis E-1 entschieden ist. Empfehlung des Plans: Schema-Bibliothek, nur für die Richtung Oberfläche → Hauptprozess.

# 53: Workflow ohne App als Bild rendern

**What to build:** Ein reiner Renderer in `src/shared/workflows/render/` zeichnet eine Definition als SVG mit denselben Formen, Marken, Wörtern und Tokens wie der Canvas in seinem heutigen Stand (37 ändert später beide); ein WASM-Rasterer macht daraus PNG. Er läuft ohne Fenster und ohne Electron, in CLI, stdio-Server und Hauptprozess.

**Type:** task

**Status:** ready-for-agent

Plan: [Workflows mit Agenten entwerfen](../specs/workflows-mit-agenten-entwerfen.md) · W6, W11 · Einstieg `src/shared/workflows/render/` (neu), geteilte Geometrie mit `WorkflowShape.vue`, `layout.ts`

## Abnahmekriterien

- [ ] `renderWorkflow(definition, options)` liefert SVG; Optionen: Ausschnitt um Knoten, hervorgehobene Knoten, hell oder dunkel, Breite, Sprache.
  - Prüfung: standard · Unit-Test mit Snapshot je Option · manual
- [ ] Knoten, Marken, Bedingungen und Namen entsprechen dem Canvas: ein Test vergleicht Positionen und Texte von Renderer und Canvas an den Skill-Workflows des Clickdummys als Fixtures.
  - Prüfung: review · Komponententest gegen Renderer · manual
- [ ] PNG entsteht ohne DOM und ohne Electron, unter 1 s für 20 Knoten auf CI.
  - Prüfung: standard · Unit-Test im Projekt `node` · manual
- [ ] Keine Schrift unter 12 px bei der Vorgabebreite; Statusfarbe immer mit Wort.
  - Prüfung: standard · Unit-Test · manual

## Comments

20.12.2026 · Aus dem Wunsch „Workflows mit Agenten entwerfen“; abgestimmt mit agenten-zugriff (Session „Agent access to Minimap“). Offen vor dem Bau: O2 (WASM-Abhängigkeit für PNG oder ohne App nur SVG). Prüftiefen sind Vorschläge.

20.12.2026 · Grilling: Empfehlungen O1–O5 angenommen. O2 entschieden: `@resvg/resvg-wasm` für PNG ohne App.

20.12.2026 · Übergabe an den Autopilot.

# 142: Canvas und Konfigurationsdialoge nachladen; Startzeit messen; Budget

**What to build:** Die Oberfläche hat keinen dynamischen Import: 347 Module und ein Einstiegspaket von 2,59 MB mit xterm, WebGL und vue-flow laden vor dem ersten Bild. Die Grammatiken von Shiki werden doppelt ausgegeben. Gemessen wird der Start nicht.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.1. Plan: [Fundament](../specs/fundament.md), Welle 4.

## Entwurf

- Vorbild: verzögerte Ansichten, Nachladen großer Bibliotheken und der eingebaute Start-Zeitmesser von Obsidian (Review 5.2, O7).
- Erst messen: Zeit vom Start des Prozesses bis zum ersten Bild und bis zur bedienbaren Startseite, über `performance.ts` und das Protokoll; `scripts/record-cold-start.mjs` gibt es schon. Werte vorher unter `## Comments`.
- `defineAsyncComponent` für `CanvasView` (160 KiB Quelltext mit vue-flow) und die Dialoge der Workflow-Konfiguration (112 KiB); `WorkflowView` (367 KiB) prüfen: Es steht im Startweg von `EnvironmentView.vue:32`.
- `src/renderer/src/preview/language.ts:2` zieht `shiki/langs` in den Hauptgraphen, obwohl der Hervorheber im Worker läuft: Die Alias-Tabelle zieht in den Worker; danach gibt es jede Grammatik einmal (heute zwei `cpp-*.js` von 838 KB, 389 Dateien, 18 MB).
- Budget: `fallow list --entry-weight` mit Toleranz in `npm run quality`, sodass der Start nicht unbemerkt wächst. Die CSP und das Laden über `file://` beachten.
- xterm bleibt im Start: Das Terminal ist die Hauptsache.

## Abnahmekriterien

- [ ] Startzeit vorher und nachher (je fünf Läufe, Median) unter `## Comments`.
- [ ] Der Einstieg der Oberfläche enthält vue-flow nicht mehr; `out/renderer` enthält jede Grammatik einmal.
- [ ] Das Budget lässt `npm run quality` scheitern, wenn der Einstieg über die Toleranz wächst (geprüft, danach zurückgenommen).
- [ ] E2E-Stufe `fake` ist grün; das Öffnen einer Canvas und der Konfiguration zeigt keinen leeren Zustand.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.1.

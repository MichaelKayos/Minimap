# 02: Canvas und Konfigurationsdialoge nachladen; Startzeit messen; Budget

**Früher:** `technik/142`

**What to build:** Die Oberfläche hat keinen dynamischen Import: 347 Module und ein Einstiegspaket von 2,59 MB mit xterm, WebGL und vue-flow laden vor dem ersten Bild. Die Grammatiken von Shiki werden doppelt ausgegeben. Gemessen wird der Start nicht.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.1. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 4.

## Entwurf

- Vorbild: verzögerte Ansichten, Nachladen großer Bibliotheken und der eingebaute Start-Zeitmesser von Obsidian (Review 5.2, O7).
- Erst messen: Zeit vom Start des Prozesses bis zum ersten Bild und bis zur bedienbaren Startseite, über `performance.ts` und das Protokoll; `scripts/record-cold-start.mjs` gibt es schon. Werte vorher unter `## Comments`.
- `defineAsyncComponent` für `CanvasView` (160 KiB Quelltext mit vue-flow) und die Dialoge der Workflow-Konfiguration (112 KiB); `WorkflowView` (367 KiB) prüfen: Es steht im Startweg von `EnvironmentView.vue:32`.
- `src/renderer/src/preview/language.ts:2` zieht `shiki/langs` in den Hauptgraphen, obwohl der Hervorheber im Worker läuft: Die Alias-Tabelle zieht in den Worker; danach gibt es jede Grammatik einmal (heute zwei `cpp-*.js` von 838 KB, 389 Dateien, 18 MB).
- Budget: `fallow list --entry-weight` mit Toleranz in `npm run quality`, sodass der Start nicht unbemerkt wächst. Die CSP und das Laden über `file://` beachten.
- xterm bleibt im Start: Das Terminal ist die Hauptsache.

## Abnahmekriterien

- [x] Startzeit vorher und nachher (je fünf Läufe, Median) unter `## Comments`.
- [x] Der Einstieg der Oberfläche enthält vue-flow nicht mehr; `out/renderer` enthält jede Grammatik einmal.
- [x] Das Budget lässt `npm run quality` scheitern, wenn der Einstieg über die Toleranz wächst (geprüft, danach zurückgenommen).
- [x] E2E-Stufe `fake` ist grün; das Öffnen einer Canvas und der Konfiguration zeigt keinen leeren Zustand.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.1.
- 2026-12-09, umgesetzt (Linux, Node 26). Nicht abgehakt: das Kriterium zu E2E-Stufe `fake`, weil der Koordinator E2E einmal je Welle fährt; das Öffnen von Canvas und Konfiguration (nun asynchron geladen) ist darin zu prüfen.
- Startzeit (Linux, Xvfb, gebaute App `out/`, je fünf Läufe, Playwright-Skript außerhalb des Repos; nur ein Linux-Wert, nichts für Windows oder macOS): neue Messung `minimap.start.first-paint` (`measureStartup` in `src/renderer/src/performance.ts`, gesetzt in `main.ts`): Beginn des Seitenladens bis zum ersten Bild nach dem Einhängen. Vorher (mit nur dieser Messung, sonst alter Stand) 212, 233, 236, 236, 382 ms, Median 236 ms; nachher 178, 188, 211, 226, 229 ms, Median 211 ms. Streuung groß, der Unterschied von rund 25 ms liegt nahe daran.
- Abweichung vom Entwurf: Gemessen wird nur das erste Bild der Oberfläche (User Timing, in einem Trace und über `performance.getEntriesByName` lesbar), nicht „bis zur bedienbaren Startseite“ und nicht über das Protokoll des Hauptprozesses; die Zeit vom Prozessstart bis zum Fenster fehlt. Das bräuchte eine Entscheidung, wo die Zahl hin soll (Folgeticket).
- Einstieg (`fallow list --entry-weight src/renderer/src/main.ts`): vorher 1 737 283 Quellbytes, 361 Module, eager u. a. `@xyflow/vue`, `shiki`, `valibot`; nachher 1 194 898 Bytes, 237 Module, ohne `@xyflow/vue` und `shiki`. Gebaut: `index-*.js` 2 647 566 B auf 1 702 870 B; `out/renderer/assets` 389 auf 307 Dateien, `cpp-*.js` einmal statt zweimal (ein `cpp` gibt es nur im Arbeits-Thread `render.worker`, 828 KB), `CanvasView`, `WorkflowView` und `WorkflowConfigDialog` als eigene Teile.
- Umgesetzt: `CanvasView` (FilePreview), `WorkflowConfigDialog` (WorkflowView) und `WorkflowView` (EnvironmentView) per `defineAsyncComponent`. Die Sprachtabelle von Shiki zieht in den Arbeits-Thread: Der Auftrag `code` trägt jetzt `fileName` statt `language`, `run-job.ts` löst die Sprache mit `languageOf` auf; ohne Sprache kommt `{}` zurück und der Text bleibt ohne Farben (wie vorher, nur mit einem Weg über den Arbeits-Thread auch für Dateien ohne Sprache). Die Oberfläche erkennt Markdown selbst (`isMarkdownName` in `file-view.ts`: `.md`, `.markdown`, wie bisher).
- Budget: `scripts/entry-budget.json` (Stand 1 194 898 Bytes, Toleranz 5 %, verbotene Pakete `@xyflow/vue` und `shiki` im Einstieg) und `scripts/lib/entry-budget.mjs`; `scripts/quality.mjs` führt es als ersten blockierenden Schritt von `npm run quality` aus (`fallow list --entry-weight --format json`). Geprüft und zurückgenommen: Budget auf 1 000 000 gesenkt gibt Exit 1 mit der Meldung zum Wachstum, `pinia` als verbotenes Paket gibt die Paketmeldung. Wächter: `tests/lint/einstiegsbudget.test.ts`. Das Budget zählt Quellbytes des Einstiegs `src/renderer/src/main.ts`, nicht die Größe des Pakets; die Größe eines Chunks prüft es nicht. CSP und `file://`: unverändert; die nachgeladenen Teile sind Dateien unter `out/renderer/assets`, der Build lief, gestartet wurde die gebaute App nur für die Messung (Fenster öffnete, erstes Bild kam).
- Tests: Die drei `EnvironmentView*.test.ts` ersetzen den Stub `WorkflowView: true` (greift bei einer asynchronen Komponente nicht, der Import lief nach dem Ende des Tests) durch `vi.mock` der Datei. Die Tests zu `renderJobOf` und neu `isMarkdownName` in `file-view.test.ts`.
- `VITEST_MAX_WORKERS=1 npm run check`: grün (432 Dateien, 4673 Tests, 15 übersprungen; Budget, dead-code, Zyklen, Grenzen bestanden). `npm run quality:change -- --base feature/fundament`: „No introduced issues in 17 changed files“, Exit 0. In der Ausgabe stehen nur berichtende Hinweise: `css-dead-surface` für `FilePreview.vue:463` (image, markdown, nothing, numbered) als „introduced design-system drift“ ohne Gate, vermutlich weil die Datei jetzt in der Änderung liegt; die Klassen sind nicht von mir.
- Offen, nicht in dieser Änderung: Beim Öffnen einer Canvas oder des Boards erscheint bis zum Laden des Teils nichts (lokale Datei, wenige Millisekunden); keine eigene Ladeanzeige. Das ist unter E2E (`fake`) zu prüfen.
- 2026-12-09, Review: Alle Kriterien halten. Geprüft: `defineAsyncComponent` für `CanvasView`, `WorkflowView` und `WorkflowConfigDialog`; gebaut liegen sie in eigenen Teilen, `index-*.js` (1 705 693 B) enthält weder vue-flow noch shiki noch die Sprachtabelle (nur im `render.worker`), jede Grammatik genau einmal (307 Dateien, ein `cpp-*.js`). `fallow list --entry-weight` heute 1 199 028 Bytes, im Budget (Grenze 1 254 642); Budget auf 1 000 000 gesenkt: `node scripts/quality.mjs` endet mit Exit 1 und der Meldung zum Wachstum, danach zurückgenommen. Die Startmessung `minimap.start.first-paint` steht als User Timing in `main.ts`; die Abweichung (nicht im Protokoll, nicht bis zur bedienbaren Startseite) ist dokumentiert. Die genannten Tests grün (16 Dateien, 218 Tests). E2E: Lauf des Koordinators am Wellenende `5b1443a` (enthält diesen Commit), Stufe `fake` 100 bestanden, darunter Canvas öffnen (`loesch.canvas`, `.vue-flow__pane` sichtbar) und „Workflow konfigurieren“; daher abgehakt. Der Hinweis `css-dead-surface` zu `FilePreview.vue` (`.image`, `.markdown`, `.nothing`, `.numbered`) ist kein Befund dieser Änderung: Der Stilblock blieb unberührt, und die Klassen sitzen auf Wurzelelementen von `FilePreviewContent`/`FilePreviewCode`, die das Scoped-Attribut von `FilePreview` tragen, also nicht tot. Keine neuen Unterdrückungen, keine abgeschwächten Tests.

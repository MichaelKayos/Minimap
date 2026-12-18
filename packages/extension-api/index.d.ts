/**
 * `@minimap/extension-api`: die Typen der API v1 für Erweiterungen von Minimap (erweiterungen/09, Q15, Q21). Eine
 * Quelle: Die Typen stehen im Host (`src/shared/extension-api/api.ts`), dieses Paket gibt sie weiter, damit Host
 * und Autoren nie auseinanderlaufen. Referenz: `docs/erweiterungs-api.md`.
 *
 * Die Sicherheitsgurte der API (kein Schreiben unter `.claude/`, in `.mcp.json` und `CLAUDE.md`, `update` nur mit
 * `expect`, kein Terminal, keine Benachrichtigung, kein Ton) halten ehrliche Erweiterungen. Sie sind kein
 * Sicherheitsrand: Ein Haupt-Teil läuft mit Node, ein Renderer-Teil im Fenster.
 *
 * Kein Semver-Versprechen vor einer öffentlichen Veröffentlichung; jede Änderung steht in `docs/breaking-changes.md`
 * (Q27).
 */
import type { ExtensionModule } from '../../src/shared/extension-api/api'

export type * from '../../src/shared/extension-api/api'
export type { CoreEvent, CoreEventName, CoreEventOf } from '../../src/shared/contract/events'
export type { Expectation } from '../../src/shared/extension-api/guards'

/** Erklärt eine Erweiterung; gibt sie unverändert zurück, nur für die Typen (`export default defineExtension({ … })`). */
export declare function defineExtension<const M extends ExtensionModule>(extension: M): M

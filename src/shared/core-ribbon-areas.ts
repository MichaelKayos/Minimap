/**
 * Die Ribbon-Bereiche des Kerns und der Kern-Erweiterungen als Listen ohne Import (erweiterungen/29): Das Manifest
 * einer Nutzer-Erweiterung prüft `before` ihres Ribbon-Bereichs dagegen, ohne die Liste `corePlugins` mitzuziehen
 * (`manifest.ts` gilt auch im MCP-Server `validate_manifest` und im Erweiterungs-Host). Ein Unit-Test hält
 * `CORE_PLUGIN_RIBBON_AREAS` gleich mit den Bereichen aus den Daten (`pluginRibbonAreas` in `./ribbon-areas.ts`).
 */

/** Die Ribbon-Bereiche des Kerns in der Reihenfolge des Ribbons. */
export const CORE_RIBBON_AREAS = [
  'workspace',
  'features',
  'workflows',
  'explorer',
  'workContexts',
  'projectMap'
] as const

/**
 * Die Ribbon-Bereiche der Kern-Erweiterungen (Inbox, Whiteboards, Pull Requests, Azure DevOps, Design-Studio,
 * Systemmonitor), vor die ein Nutzer-Bereich stehen darf. Das Studio war bis erweiterungen/36 ein Bereich des Kerns; ein
 * Nutzer-Bereich darf weiter davor stehen.
 */
export const CORE_PLUGIN_RIBBON_AREAS = [
  'inbox',
  'whiteboards',
  'pull-requests',
  'azure-devops',
  'studio',
  'monitor'
] as const

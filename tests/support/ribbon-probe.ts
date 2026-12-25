/**
 * Eine Probe-Erweiterung mit Ribbon-Bereich (erweiterungen/18), nur in Tests: Bereich `probe` vor Workflows, mit
 * Übersichtsseite `probe-page`, Fokus in die Liste, „+“ in der Kopfzeile (erweiterungen/30) und Namen aus dem
 * eigenen Katalog. Tests setzen sie mit
 * `vi.mock('@src/shared/plugins', …)` in die Liste, ihre Texte mit `vi.mock('@src/shared/plugins/messages', …)`, und zeigen so, dass sie ankommt und ohne fremde Datei unter
 * `src/` wieder geht.
 */
import { catalogType, definePlugin, pluginMessages } from '@src/shared/plugins/define'

export const ribbonProbeMessages = pluginMessages({
  de: { probe: { area: 'Probe', add: 'Probe hinzufügen' } },
  en: { probe: { area: 'Probe area', add: 'Add probe' } }
})

const listProbeMessages = pluginMessages({
  de: { listProbe: { area: 'Liste' } },
  en: { listProbe: { area: 'List' } }
})

/** Seite und Ribbon-Bereich der Probe; Nutzer-Proben bringen ihre aus dem Manifest (`mit-ribbon.json`). */
const ribbonParts = {
  pages: { 'probe-page': {} },
  ribbonAreas: {
    probe: {
      title: (m: (typeof ribbonProbeMessages)['de']) => m.probe.area,
      icon: 'list',
      overview: true,
      page: 'probe-page',
      focus: true,
      before: 'workflows',
      // Das „+“ der Kopfzeile (erweiterungen/30): Es öffnet das Menü der Liste.
      add: { title: (m: (typeof ribbonProbeMessages)['de']) => m.probe.add }
    }
  }
} as const

export const ribbonProbe = definePlugin({
  id: 'probe',
  contract: {},
  catalog: catalogType<typeof ribbonProbeMessages>(),
  settings: {},
  menuCommands: {},
  ...ribbonParts
})

/**
 * Eine zweite Probe mit Ribbon-Bereich ohne Übersicht (erweiterungen/22): nur eine Liste mit Fokus, vor Studio, wie
 * die Worktrees. So bleiben die Wege ohne Übersicht und der Zähler als bloße Zahl geprüft, wenn eine Kern-Erweiterung
 * mit solchem Bereich fehlt.
 */
export const listProbe = definePlugin({
  id: 'list-probe',
  contract: {},
  catalog: catalogType<typeof listProbeMessages>(),
  settings: {},
  menuCommands: {},
  pages: {},
  ribbonAreas: {
    'list-probe': {
      title: (m) => m.listProbe.area,
      icon: 'list',
      overview: false,
      focus: true,
      before: 'workContexts'
    }
  }
})

/** Die Liste der Kern-Erweiterungen mit der Probe: für `vi.mock('@src/shared/plugins', …)`. */
export const withRibbonProbe = () => ({ corePlugins: [ribbonProbe] })

/** Die Texte beider Proben: für `vi.mock('@src/shared/plugins/messages', …)`, ohne die der Kern-Erweiterungen. */
export const withProbeTexts = () => ({
  coreMessages: { probe: ribbonProbeMessages, 'list-probe': listProbeMessages }
})

/** Die Liste mit beiden Proben: mit und ohne Übersicht. */
export const withBothProbes = () => ({ corePlugins: [ribbonProbe, listProbe] })

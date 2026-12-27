/** Anfragen des Bereichs Suche. */
import { search } from '../../../shared/contract/search'
import { linkExcerpt, linksOf, type TextSearches, type FileSearch } from '../../explorer'
import type { WindowRegistry } from '../../ports/window-registry'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { Logger } from '../../ports/logger'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import type { ScopeOf } from '../../page/connection-scope'

export function routeSearch(
  router: AppRouter,
  files: EnvironmentFiles,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  scopeOf: ScopeOf,
  log: Pick<Logger, 'error'>,
  searches: FileSearch,
  texts: TextSearches
): Disposable {
  return router.area(search, {
    linkExcerpt: async (input, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? linkExcerpt(files, environment.path, input) : { kind: 'missing' as const }
    },
    markdownLinks: async (path, sender) => {
      const environment = registry.environmentOf(sender)
      if (!environment) return { incoming: [], outgoing: [], truncated: true }
      return linksOf(path, await searches.markdownOf(files, environment.path, scopeOf(sender)))
    },
    markdownSuggestions: async (_input, sender) => {
      const environment = registry.environmentOf(sender)
      if (!environment) return { documents: [], files: [], truncated: true }
      const { documents, files: paths, truncated } = await searches.markdownOf(files, environment.path, scopeOf(sender))
      // Nur Namen und Überschriften übertragen, nie die Linkliste oder Datei-Inhalte.
      let remaining = 10000
      const entries = documents.map(({ path, headings }) => {
        const labels = headings.slice(0, Math.max(0, remaining)).map((heading) => heading.text)
        remaining -= headings.length
        return { path, headings: labels }
      })
      return { documents: entries, files: paths, truncated: truncated || remaining < 0 }
    },
    markdownPaths: async (_input, sender) => {
      const environment = registry.environmentOf(sender)
      if (!environment) return { paths: [], truncated: true }
      const { documents, truncated } = await searches.markdownOf(files, environment.path, scopeOf(sender))
      return { paths: documents.map((doc) => doc.path), truncated }
    },
    start: (searchId, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment) searches.startFileSearch(files, environment.path, searchId, sender, scopeOf, log)
    },
    stop: (_input, sender) => searches.stopFileSearch(sender, scopeOf),
    textStart: (input, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment) texts.startTextSearch(environment.path, input, sender, scopeOf, log)
    },
    textStop: (_input, sender) => texts.stopTextSearch(sender, scopeOf)
  })
}

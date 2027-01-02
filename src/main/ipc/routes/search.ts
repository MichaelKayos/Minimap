/** Suche im Fenster: Ergebnisse und Ströme kommen aus demselben Tor wie für die CLI (dateien/93, 97). */
import {
  filesLinkExcerpt,
  filesMarkdownLinks,
  filesMarkdownSuggestions
} from '../../../shared/agent-api/operations/read-files'
import { fileSearch, fileSearchText } from '../../../shared/agent-api/operations/watch-files'
import { search } from '../../../shared/contract/search'
import { operationRequest } from '../../../shared/contract/operation-request'
import { WindowPart } from '../../page/connection-scope'
import { publish } from '../../page/publish'
import type { WindowConnection } from '../../ports/connection'
import type { Disposable } from '../../ports/disposable'
import type { AppRouter } from '../sender'
import { askGate, followWindow, type AgentOperationParts } from './agent-operations'

/** Je Suchart ein Lauf pro Fenster. Der Dienst endet mit dem Strom, auch ohne Abmeldung. */
class Subscription implements Disposable {
  current?: Disposable
  dispose(): void {
    this.current?.dispose()
    delete this.current
  }
}

function windowSearch({ scopeOf, registry }: AgentOperationParts) {
  const running = new WindowPart<Subscription>()
  return {
    stop: (_input: unknown, sender: WindowConnection) => running.find(scopeOf(sender))?.dispose(),
    start(sender: WindowConnection, run: () => Disposable) {
      const window = scopeOf(sender)
      if (!window.alive) return
      const subscription = running.of(window, () => new Subscription())
      subscription.dispose()
      if (registry.environmentOf(sender)) subscription.current = run()
    }
  }
}

export function routeSearch(router: AppRouter, parts: AgentOperationParts): Disposable {
  const excerpt = askGate(parts, operationRequest(filesLinkExcerpt))
  const links = askGate(parts, operationRequest(filesMarkdownLinks))
  const suggestions = askGate(parts, operationRequest(filesMarkdownSuggestions))
  const files = windowSearch(parts)
  const texts = windowSearch(parts)
  const list = followWindow(parts, fileSearch)
  const find = followWindow(parts, fileSearchText)
  return router.area(search, {
    linkExcerpt: async (input, sender) => {
      const result = await excerpt(input, sender)
      return 'reason' in result ? { kind: 'missing' as const } : result.value
    },
    markdownLinks: async (path, sender) => {
      const result = await links({ path }, sender)
      return 'reason' in result ? { incoming: [], outgoing: [], truncated: true } : result.value
    },
    markdownSuggestions: async (_input, sender) => {
      const result = await suggestions({}, sender)
      return 'reason' in result ? { documents: [], files: [], truncated: true } : result.value
    },
    start: (searchId, sender) =>
      files.start(sender, () =>
        list(
          { searchId },
          sender,
          (chunk) => publish(sender, search.files, chunk),
          () => publish(sender, search.files, { searchId, files: [], done: true, truncated: true, unreadable: 1 })
        )
      ),
    stop: files.stop,
    textStart: (input, sender) =>
      texts.start(sender, () =>
        find(
          input,
          sender,
          (chunk) => publish(sender, search.text, chunk),
          () =>
            publish(sender, search.text, {
              searchId: input.searchId,
              matches: [],
              done: true,
              truncated: false,
              failure: 'failed'
            })
        )
      ),
    textStop: texts.stop
  })
}

/**
 * Die Rückfragen vor dem Abschalten einer Kern-Erweiterung (erweiterungen/07, 08, Q11), für alle Fenster: Erst
 * schließt jedes Fenster eines Ordners ihre Felder ab (Speichern, Verwerfen, Abbrechen wie beim Schließen einer
 * geänderten Datei), das schaltende zuerst, dann die übrigen eines nach dem anderen, wie beim Beenden der App. Dann
 * fragt das schaltende Fenster nach ihrer laufenden Arbeit mit der Rückfrage des Beendens (Inbox: laufende Turns).
 * „Abbrechen“ an einer Stelle lässt die Erweiterung an. Abschalten selbst geht danach über `disabledPlugins`.
 */
import { app } from '../../../shared/contract/app'
import { messages } from '../../../shared/i18n/current'
import { corePlugins } from '../../../shared/plugins'
import type { ScopeOf } from '../../page/connection-scope'
import { publish } from '../../page/publish'
import { readyToAsk, windowQuestions } from '../../page/window-question'
import type { WindowConnection } from '../../ports/connection'
import type { DialogHost } from '../../ports/host-dialog'
import type { WindowRegistry } from '../../ports/window-registry'
import type { Quit } from '../../quit'
import type { PluginContributions } from './contributions'

interface SwitchOffParts {
  registry: Pick<WindowRegistry, 'environmentPages' | 'focusPage'>
  scopes: { scopeOf: ScopeOf }
  dialog: Pick<DialogHost, 'message'>
  contributions?: Pick<PluginContributions, 'runningWorkOf'> | undefined
  quit: Pick<Quit, 'askSwitchOff'>
}

export function createSwitchOff({ registry, scopes, dialog, contributions, quit }: SwitchOffParts) {
  // Ein Fenster, das schließt, neu lädt oder abstürzt, hat keine Felder mehr zu verlieren.
  const panes = windowQuestions<boolean>(true)

  function panesFinished(id: string, page: WindowConnection): Promise<boolean> {
    if (!readyToAsk(page)) return Promise.resolve(true)
    return panes.ask(page, scopes.scopeOf, (requestId) => publish(page, app.pluginLeaving, { requestId, plugin: id }))
  }

  return {
    /** `true`: Die Erweiterung `id` darf aus; gefragt hat, wer musste. */
    async mayDisable(id: string, sender: WindowConnection): Promise<boolean> {
      const pages = registry.environmentPages().map(({ page }) => page)
      const ordered = [
        ...pages.filter((page) => page.id === sender.id),
        ...pages.filter((page) => page.id !== sender.id)
      ]
      for (const page of ordered) if (!(await panesFinished(id, page))) return false
      const work = contributions?.runningWorkOf(id) ?? []
      if (!work.length) return true
      const name = corePlugins.find((plugin) => plugin.id === id)?.title?.(messages()) ?? id
      return quit.askSwitchOff(sender, name, work, { dialog, scopeOf: scopes.scopeOf, windows: registry })
    },
    /** Nur das Fenster, das gefragt wurde, darf antworten. */
    panesAnswered: panes.answer
  }
}

export type SwitchOff = ReturnType<typeof createSwitchOff>

/**
 * Die Nutzer-Erweiterungen für das Fenster (erweiterungen/10, 11, Q16, Q7): die Liste aus Nutzerdaten und dem Ordner
 * des Fensters, jedes Mal neu gelesen, ohne Ordner (Startseite) nur die Nutzerdaten. Vertrauen und Zurücknehmen gelten
 * immer dem Ordner des Fensters, das fragt; ohne Ordner `no-folder`.
 *
 * Mit dem Erweiterungs-Host-Prozess (erweiterungen/12): Was die Aufsicht abschaltete (Absturz, lädt nicht), steht in
 * der Liste als fehlgeschlagen mit Grund. Nach jedem Lesen, Vertrauen und Zurücknehmen gleicht sie ab, welche
 * Haupt-Teile laufen. `call` reicht einen Aufruf `ext.<id>.<name>` an die Instanz für den Ordner des Fensters.
 */
import { userExtensions } from '../../../shared/contract/user-extensions'
import { instanceKeyOf, type UserExtension } from '../../../shared/extension-api/discover'
import { channelOf } from '../../../shared/extension-api/own-contract'
import type { Disposable } from '../../ports/disposable'
import type { WindowRegistry } from '../../ports/window-registry'
import type { ExtensionHost } from '../plugins/extension-host'
import type { UserExtensions } from '../plugins/user-extensions'
import type { AppRouter } from '../sender'

const noFolder = { reason: 'no-folder' } as const

/** Was die Routen vom Erweiterungs-Host brauchen, dazu der Neustart der App (Q23). */
export type HostRoutes = Pick<ExtensionHost, 'call' | 'failures' | 'refresh' | 'safeMode'> & {
  /** Startet die App neu, mit oder ohne Erweiterungen von Nutzern, über den Ablauf zum Beenden. */
  restart(safeMode: boolean): void
  /** Die Eingreifer der Nutzer-Erweiterungen (architecture/136); ohne sie fragt die Kette nur Kern-Erweiterungen. */
  interceptors?: ExtensionHost['interceptors']
  checksReady?(): Promise<void>
  diagnostic?(
    sender: import('../../ports/connection').Connection,
    key: string,
    event: import('../../../shared/diagnostics/extension').DiagnosticEvent
  ): void
  /** Setzt das Statuswort des Haupt-Teils einer Instanz (erweiterungen/28); ohne bleibt keins. */
  status?(key: string, word: string | null): void
  /** Das gesetzte Statuswort des Haupt-Teils einer Instanz (erweiterungen/28). */
  statusOf?(key: string): string | undefined
}

export function routeUserExtensions(
  router: AppRouter,
  extensions: Pick<UserExtensions, 'list' | 'trust' | 'revokeTrust' | 'keyOf'>,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  host: HostRoutes
): Disposable {
  const folderOf = (sender: Parameters<WindowRegistry['environmentOf']>[0]) => registry.environmentOf(sender)?.path
  /** Den abgesicherten Start sagt nur das erste Fenster, das fragt, einmal je Lauf (Abnahme 06). */
  let announced = false
  /** Was die Aufsicht abschaltete, steht als fehlgeschlagen mit ihrem Grund: je Instanz, aus diesem Ordner. */
  const withFailures = (listed: UserExtension[]): (UserExtension & { status?: string })[] => {
    const failures = host.failures()
    return listed.map((one) => {
      const reason = one.state.kind === 'ready' ? failures.get(instanceKeyOf(one)) : undefined
      if (reason) return { ...one, state: { kind: 'failed', reason } }
      // Das Wort des Haupt-Teils, für ein Fenster, das nach dem Setzen öffnet (erweiterungen/28).
      const status = one.state.kind === 'ready' ? host.statusOf?.(instanceKeyOf(one)) : undefined
      return status === undefined ? one : { ...one, status }
    })
  }
  /** Nach dem Lesen und Vertrauen: Welche Haupt-Teile laufen, gleicht die Aufsicht im Hintergrund ab. */
  const refreshed = <T>(result: T): T => {
    void host.refresh()
    return result
  }
  return router.area(userExtensions, {
    list: async (_input, sender) => refreshed(withFailures(await extensions.list(folderOf(sender)))),
    trust: ({ hashes }, sender) => {
      const folder = folderOf(sender)
      return folder ? refreshed(extensions.trust(folder, hashes)) : noFolder
    },
    revokeTrust: (_input, sender) => {
      const folder = folderOf(sender)
      return folder ? refreshed(extensions.revokeTrust(folder)) : noFolder
    },
    call: ({ channel, input }, sender) => {
      const target = channelOf(channel)
      return host.call(target && extensions.keyOf(target.id, folderOf(sender)), target?.name ?? '', input)
    },
    mode: () => {
      const announce = host.safeMode && !announced
      announced ||= announce
      return { safeMode: host.safeMode, announce }
    },
    restart: ({ safeMode }) => host.restart(safeMode)
  })
}

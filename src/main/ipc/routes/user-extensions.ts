/**
 * Die Nutzer-Erweiterungen für das Fenster (erweiterungen/10, 11, Q16, Q7): die Liste aus Nutzerdaten und dem Ordner
 * des Fensters, jedes Mal neu gelesen, ohne Ordner (Startseite) nur die Nutzerdaten. Vertrauen und Zurücknehmen gelten
 * immer dem Ordner des Fensters, das fragt; ohne Ordner `no-folder`. Zurücknehmen fragt erst nach Ungespeichertem,
 * speichert dann und lädt jedes Fenster des Ordners neu (erweiterungen/96, `windows/reload-pages.ts`). Diese Fenster
 * stellen die Vertrauensfrage nicht gleich wieder (`justRevoked`, E297). Bis ihre alten Seiten weg sind, nimmt der Ordner
 * kein Vertrauen an: Sonst holte es sich eine Erweiterung beim Gehen zurück (M2-62).
 *
 * Für die Nutzerdaten gilt dasselbe im ganzen Profil (erweiterungen/97): Der Entzug lädt jedes Fenster neu, und solange
 * irgendeine alte Seite noch da ist, nimmt niemand Vertrauen an. Fragen darf je Inhalt nur das erste Fenster des Laufs
 * (`claimUserQuestion`); vertraut eins, erfahren es die anderen (`userTrusted`) und lesen neu.
 *
 * Mit dem Erweiterungs-Host-Prozess (erweiterungen/12): Was die Aufsicht abschaltete (Absturz, lädt nicht), steht in
 * der Liste als fehlgeschlagen mit Grund. Nach jedem Lesen, Vertrauen und Zurücknehmen gleicht sie ab, welche
 * Haupt-Teile laufen. `call` reicht einen Aufruf `ext.<id>.<name>` an die Instanz für den Ordner des Fensters.
 */
import type { AbsolutePath } from '../../../shared/brands'
import { userExtensions } from '../../../shared/contract/user-extensions'
import { instanceKeyOf, type UserExtension } from '../../../shared/extension-api/discover'
import { USER_DATA, type TrustedHashes } from '../../../shared/extension-api/trust'
import { channelOf } from '../../../shared/extension-api/own-contract'
import type { Disposable } from '../../ports/disposable'
import type { WindowRegistry } from '../../ports/window-registry'
import { publish } from '../../page/publish'
import type { ExtensionHost } from '../plugins/extension-host'
import type { UserExtensions } from '../plugins/user-extensions'
import type { PageReload } from '../../windows'
import type { AppRouter } from '../sender'

const noFolder = { reason: 'no-folder' } as const

/** Was die Routen vom Erweiterungs-Host brauchen, dazu der Neustart der App (Q23). */
export type HostRoutes = Pick<ExtensionHost, 'call' | 'failures' | 'refresh' | 'safeMode'> & {
  coreAvailable?: import('../plugins/plugin-service').PluginService['reports']['core']
  coreLifecycle?: import('../plugins/plugin-service').PluginService['read']['coreLifecycle']
  activated?(key: string, sender: import('../../ports/connection').Connection): void
  lifecycleOf?(key: string): import('../../../shared/plugins/lifecycle').PluginLifecycle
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
  registry: Pick<WindowRegistry, 'environmentOf' | 'environmentPages' | 'pages'>,
  host: HostRoutes,
  reload: PageReload
): Disposable {
  const folderOf = (sender: Parameters<WindowRegistry['environmentOf']>[0]) => registry.environmentOf(sender)?.path
  /** Den abgesicherten Start sagt nur das erste Fenster, das fragt, einmal je Lauf (Abnahme 06). */
  let announced = false
  /** Die Seiten, die nach einem Entzug neu laden, bis sie danach fragten; mit dem Ordner, dem er galt. */
  const reloading = new Map<number, string>()
  /** Merkt vor dem Neuladen, wessen Vertrauensfrage ausbleibt; nach einem gescheiterten Entzug niemanden. */
  const revokedIn = (folder: AbsolutePath): ReturnType<UserExtensions['revokeTrust']> => {
    const result = extensions.revokeTrust(folder)
    if ('reason' in result) return result
    for (const { environment, page } of registry.environmentPages())
      if (environment.path === folder) reloading.set(page.pageId, folder)
    return result
  }
  /** Nach welchen Inhalten der Nutzerdaten in diesem Lauf schon gefragt wurde, als `<id> <hash>`. */
  const askedUser = new Set<string>()
  /** Die Seiten, die nach dem Entzug für die Nutzerdaten neu laden: Ihre erste Anfrage zählt als gefragt (E297). */
  const reloadingUser = new Set<number>()
  const revokedUser = () => {
    const result = extensions.revokeTrust(USER_DATA)
    if (!('reason' in result)) for (const { pageId } of registry.pages()) reloadingUser.add(pageId)
    return result
  }
  function mayAskUser(hashes: TrustedHashes, pageId: number): boolean {
    // Die alte Seite darf die Frage der neuen nicht verbrauchen.
    if (reload.leaving()) return false
    const fresh = Object.entries(hashes)
      .map(([id, hash]) => `${id} ${hash}`)
      .filter((one) => !askedUser.has(one))
    fresh.forEach((one) => askedUser.add(one))
    return !reloadingUser.delete(pageId) && fresh.length > 0
  }
  /** Was die Aufsicht abschaltete, steht als fehlgeschlagen mit ihrem Grund: je Instanz, aus diesem Ordner. */
  const withFailures = (listed: UserExtension[]) => {
    const failures = host.failures()
    return listed.map((one) => {
      if (one.state.kind !== 'ready') return one
      const key = instanceKeyOf(one)
      const reason = failures.get(key)
      if (reason) return { ...one, state: { kind: 'failed' as const, reason } }
      // Das Wort des Haupt-Teils, für ein Fenster, das nach dem Setzen öffnet (erweiterungen/28).
      const status = host.statusOf?.(key)
      const lifecycle = one.manifest?.main ? host.lifecycleOf?.(key) : undefined
      return { ...one, ...(status !== undefined && { status }), ...(lifecycle && { lifecycle }) }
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
      if (!folder) return noFolder
      return reload.leaving(folder) ? { reason: 'failed' } : refreshed(extensions.trust(folder, hashes))
    },
    revokeTrust: (_input, sender) => {
      const folder = folderOf(sender)
      return folder ? reload.ofEnvironment(folder, () => refreshed(revokedIn(folder))) : noFolder
    },
    trustUser: ({ hashes }, sender) => {
      if (reload.leaving()) return { reason: 'failed' }
      const result = refreshed(extensions.trust(USER_DATA, hashes))
      if ('saved' in result)
        for (const page of registry.pages())
          if (page.id !== sender.id) publish(page, userExtensions.userTrusted, hashes)
      return result
    },
    revokeUserTrust: () => reload.everyWindow(() => refreshed(revokedUser())),
    claimUserQuestion: ({ hashes }, sender) => mayAskUser(hashes, sender.pageId),
    justRevoked: (_input, sender) => {
      const folder = folderOf(sender)
      // Die alte Seite darf die Auskunft der neuen nicht verbrauchen.
      if (folder && reload.leaving(folder)) return false
      const revoked = reloading.get(sender.pageId)
      reloading.delete(sender.pageId)
      return revoked !== undefined && revoked === folder
    },
    reloadWindow: (_input, sender) => reload.one(sender),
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

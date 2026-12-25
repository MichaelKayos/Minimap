/** Anfragen der Sandbox-Projekte (ADR 0048): anlegen und wie jeden Ordner öffnen, Änderungen lesen, jederzeit löschen, verwaiste behalten oder löschen, Umzug beim Beenden. */
import { sandbox } from '../../../shared/contract/sandbox'
import type { AbsolutePath } from '../../../shared/brands'
import type { SandboxReply } from '../../../shared/sandbox/model'
import type { EnvironmentOpener } from '../../environment'
import type { Disposable } from '../../ports/disposable'
import type { SandboxChangesOf, Sandboxes, SandboxOrphans, SandboxRemoval } from '../../sandbox'
import type { WindowConnection } from '../../ports/connection'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'

export function routeSandbox(
  router: AppRouter,
  sandboxes: Pick<Sandboxes, 'create'> & {
    changesOf: SandboxChangesOf
    moving(): string[]
    stopMoving(): void
    removal: SandboxRemoval
    orphans: Pick<SandboxOrphans, 'list' | 'find' | 'withForeignWriter' | 'keep'>
  },
  opener: Pick<EnvironmentOpener, 'openEnvironment' | 'recentEnvironments'>,
  registry: Pick<WindowRegistry, 'environmentOf' | 'startPage'>
): Disposable {
  const inRecent = (path: string): AbsolutePath | undefined =>
    opener.recentEnvironments().find((recent) => recent.path === path && recent.sandbox)?.path

  /** Ein Fenster darf nur die Sandbox nennen, die es zeigt, die Startseite nur eine aus ihrer Liste. */
  function named(path: string, sender: WindowConnection): AbsolutePath | undefined {
    const shown = registry.environmentOf(sender)
    if (shown) return shown.sandbox && shown.path === path ? shown.path : undefined
    return registry.startPage()?.id === sender.id ? inRecent(path) : undefined
  }

  /** Verwaiste zeigt nur die Startseite, auch solche ohne Eintrag in „Zuletzt geöffnet“. */
  const orphanFor = (path: string, sender: WindowConnection): AbsolutePath | undefined =>
    registry.startPage()?.id === sender.id ? sandboxes.orphans.find(path) : undefined

  async function create(origin: WindowConnection, keepOrigin: boolean): Promise<SandboxReply> {
    const created = await sandboxes.create()
    if ('reason' in created) return created
    await opener.openEnvironment(created.path, origin, { keepOrigin })
    return { created: true }
  }
  return router.area(sandbox, {
    create: (_input, sender) => create(sender, false),
    createBeside: (_input, sender) => create(sender, true),
    moving: () => sandboxes.moving(),
    stopMoving: () => sandboxes.stopMoving(),
    // Nur für Einträge der Liste: Ein fremder Pfad startet kein Git.
    changes: async (path, sender) => {
      const known = inRecent(path) ?? named(path, sender) ?? sandboxes.orphans.find(path)
      return known ? sandboxes.changesOf(known) : { reason: 'unknown' }
    },
    work: async (path, sender) => {
      const known = named(path, sender)
      return known ? sandboxes.removal.work(known) : { reason: 'unknown' }
    },
    remove: async (path, sender) => {
      const known = named(path, sender) ?? orphanFor(path, sender)
      return known ? sandboxes.removal.remove(known, sender) : { reason: 'not-sandbox' }
    },
    removing: () => sandboxes.removal.removing(),
    takeRefusal: (_input, sender) => {
      const shown = registry.environmentOf(sender)
      return shown ? sandboxes.removal.takeRefusal(shown.path) : null
    },
    // Ein Pfad gilt nur, wenn das Aufräumen ihn selbst gefunden hat; das prüft `orphans` je Aufruf.
    orphans: () => sandboxes.orphans.list(),
    foreignWriters: () => sandboxes.orphans.withForeignWriter(),
    keepOrphan: async (path, sender) => {
      const result = await sandboxes.orphans.keep(path, sender)
      return 'kept' in result ? { ...result, gaps: [...result.gaps] } : result
    }
  })
}

/**
 * Anfragen des Bereichs Studio (design-studio/08). Es zählt nur die Umgebung
 * des Fensters (S8); geschrieben wird nur hier im Hauptprozess (S2). Nach
 * jedem Schreiben liest der Wächter des Fensters gleich neu.
 */
import { sessionByAnyId } from '../../../shared/session'
import { receivesStudioFeedback } from '../../../shared/studio/session-target'
import type { AbsolutePath } from '../../../shared/brands'
import { studio, type ResolvedSource, type StudioWriteResult } from '../../../shared/contract/studio'
import { readPrototypeText } from '../../../shared/studio/prototype-file'
import { sourceUrl } from '../../../shared/studio/source'
import type { StudioWriteReason } from '../../../shared/studio/model'
import type { Refused } from '../../../shared/file-problem'
import {
  changePrototype,
  createPrototype,
  createStudioAssignments,
  createStudioSources,
  createStudioWatch,
  prototypeEntry,
  removePrototype
} from '../../studio'
import type { Sessions } from '../../sessions'
import type { AppData } from '../../ports/app-data'
import type { Disposable } from '../../ports/disposable'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { FileWatcher } from '../../ports/file-watcher'
import type { Logger } from '../../ports/logger'
import type { WindowConnection } from '../../ports/connection'
import type { WindowRegistry } from '../../ports/window-registry'
import type { ScopeOf } from '../../page/connection-scope'
import type { AppRouter } from '../sender'

interface StudioParts {
  files: EnvironmentFiles
  watcher: FileWatcher
  appData: AppData
  registry: Pick<WindowRegistry, 'environmentOf'>
  scopeOf: ScopeOf
  /** Die Sessions der Umgebung, für den Arbeitsordner der zugeordneten Session (S12). */
  sessionsOf: Pick<Sessions, 'environmentSessions'>['environmentSessions']
  log: Pick<Logger, 'error'>
  /** Die Uhr beim Anlegen; im Test fest. */
  now?: () => Date
}

const noEnvironment: Refused<'no-environment'> = { reason: 'no-environment' }

export function routeStudio(router: AppRouter, parts: StudioParts): Disposable {
  const { files, registry, log } = parts
  const assignments = createStudioAssignments(parts.appData)
  const sources = createStudioSources({ files, assignments, sessionsOf: parts.sessionsOf })
  const { watcher, scopeOf } = parts
  const watch = createStudioWatch({ files, watcher, scopeOf, assignments, sources, log })
  const now = parts.now ?? (() => new Date())

  /** Führt eine Änderung in der Umgebung des Fensters aus und liest danach gleich neu. */
  async function write(
    sender: WindowConnection,
    action: (environment: AbsolutePath) => Promise<{ ok: true } | Refused<StudioWriteReason>>
  ): Promise<StudioWriteResult> {
    const environment = registry.environmentOf(sender)?.path
    if (!environment) return noEnvironment
    const result = await action(environment)
    await watch.refresh(sender)
    return 'reason' in result ? { reason: result.reason } : { ok: true }
  }

  function forgetAssignment(environment: AbsolutePath, id: string): void {
    try {
      assignments.assign(environment, id, undefined)
    } catch (error) {
      log.error('Studio: Zuordnung vergessen', error)
    }
  }

  async function resolveSource(id: string, sender: WindowConnection): Promise<ResolvedSource | Refused<'gone'>> {
    const environment = registry.environmentOf(sender)?.path
    const entry = prototypeEntry(id)
    if (!environment || !entry) return { reason: 'gone' }
    const read = await files.readText(environment, entry)
    const parsed = 'reason' in read ? undefined : readPrototypeText(read.text)
    if (!parsed || 'reason' in parsed || parsed.kind !== 'ok') return { reason: 'gone' }
    const { source } = parsed.prototype
    if (!source) return { kind: 'none' }
    if (source.kind === 'url') return { kind: 'url', url: sourceUrl(source) }
    const { root, where } = await sources.fileRoot(environment, id)
    return { kind: 'file', root, path: source.path, where }
  }

  return router.area(studio, {
    show: (_input, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment) watch.show(environment.path, sender)
    },
    create: ({ id, name, source }, sender) =>
      write(sender, (environment) =>
        createPrototype(files, environment, { id, name, createdAt: now().toISOString(), source })
      ),
    rename: ({ id, version, name }, sender) =>
      write(sender, (environment) => changePrototype(files, environment, id, version, { name })),
    // Mit der Datei geht ihre Zuordnung: Sonst sammeln sich Einträge in `studio.json`.
    remove: ({ id, version }, sender) =>
      write(sender, async (environment) => {
        const removed = await removePrototype(files, environment, id, version)
        if ('ok' in removed) forgetAssignment(environment, id)
        return removed
      }),
    assign: ({ id, session, expected }, sender) =>
      write(sender, async (environment) => {
        try {
          if (session) {
            const target = sessionByAnyId(await parts.sessionsOf(environment, { fresh: true }), session)
            if (!target || !receivesStudioFeedback(target)) return { reason: 'unsupported-session' }
            if (registry.environmentOf(sender)?.path !== environment) return noEnvironment
          }
          const outcome = assignments.assign(environment, id, session ?? undefined, expected)
          if (outcome !== 'assigned') return { reason: outcome }
          if (assignments.of(environment)[id] !== (session ?? undefined)) return { reason: 'failed' }
          return { ok: true }
        } catch (error) {
          log.error('Studio: Session zuordnen', error)
          return { reason: 'failed' }
        }
      }),
    resolveSource: ({ id }, sender) => resolveSource(id, sender)
  })
}

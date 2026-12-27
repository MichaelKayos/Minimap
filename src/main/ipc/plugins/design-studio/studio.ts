import { publicInventory } from '../../../page/runtime-inventory'
/**
 * Anfragen des Bereichs Studio (design-studio/08). Es zählt nur die Umgebung
 * des Fensters (S8); geschrieben wird nur hier im Hauptprozess (S2). Nach
 * jedem Schreiben liest der Wächter des Fensters gleich neu.
 */
import { sessionByAnyId } from '../../../../shared/session'
import { receivesStudioFeedback } from '../../../../shared/studio/session-target'
import type { AbsolutePath, SessionId } from '../../../../shared/brands'
import { studio, type ResolvedSource, type StudioWriteResult } from '../../../../shared/contract/studio'
import { readPrototypeText } from '../../../../shared/studio/prototype-file'
import { sourceUrl } from '../../../../shared/studio/source'
import type { StudioWriteReason } from '../../../../shared/studio/model'
import type { Refused } from '../../../../shared/file-problem'
import {
  changePrototype,
  productModel,
  readModelEvidence,
  createPrototype,
  createStudioSources,
  createStudioWatch,
  chosenLinkFor,
  defaultLinkFor,
  prototypeEntry,
  removePrototype,
  type AssignmentChanges,
  type GuidanceOf
} from '../../../studio'
import type { Sessions } from '../../../sessions'
import type { StudioProfile } from '../../../ports/studio-profile'
import type { Disposable } from '../../../ports/disposable'
import type { EnvironmentFiles } from '../../../ports/environment-files'
import type { FileWatcher } from '../../../ports/file-watcher'
import type { Logger } from '../../../ports/logger'
import type { WindowConnection } from '../../../ports/connection'
import type { WindowRegistry } from '../../../ports/window-registry'
import type { ScopeOf } from '../../../page/connection-scope'
import type { AppRouter } from '../../sender'

interface StudioParts {
  files: EnvironmentFiles
  watcher: FileWatcher
  studioProfile: StudioProfile
  studioInventory?: ReturnType<typeof import('../../../page/runtime-inventory').createRuntimeInventory>['read']
  registry: Pick<WindowRegistry, 'environmentOf'>
  scopeOf: ScopeOf
  /** Die Sessions der Umgebung, für den Arbeitsordner der zugeordneten Session (S12). */
  sessionsOf: Pick<Sessions, 'environmentSessions'>['environmentSessions']
  log: Pick<Logger, 'error'>
  /** Meldet geänderte Zuordnungen den Designsystemen: Sie lesen dann den Worktree der Session neu (D22). */
  assignmentChanges: Pick<AssignmentChanges, 'changed'>
  /** Die Uhr beim Anlegen; im Test fest. */
  now?: () => Date
  /** Der Hash der Leitlinien einer Fassung der Ideen (D38, `./guidance.ts`); ohne hat eine Fassung keinen. */
  guidanceOf?: GuidanceOf
}

const noEnvironment: Refused<'no-environment'> = { reason: 'no-environment' }

export function routeStudio(router: AppRouter, parts: StudioParts): Disposable {
  const { files, registry, log } = parts
  const assignments = parts.studioProfile.assignments
  const sources = createStudioSources({ files, assignments, sessionsOf: parts.sessionsOf })
  const { watcher, scopeOf } = parts
  const watch = createStudioWatch({ files, watcher, scopeOf, assignments, sources, log })
  const now = parts.now ?? (() => new Date())
  const guidanceOf: GuidanceOf = parts.guidanceOf ?? (() => Promise.resolve(null))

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
    const outcome = assignments.assign(environment, id, undefined)
    if (outcome === 'failed') log.error('Studio: Zuordnung vergessen', outcome)
  }

  /** Nimmt die Session Rückmeldungen an, und zeigt das Fenster noch diese Umgebung? */
  async function refusedSession(
    environment: AbsolutePath,
    session: SessionId,
    sender: WindowConnection
  ): Promise<Refused<'unsupported-session' | 'no-environment'> | undefined> {
    const target = sessionByAnyId(await parts.sessionsOf(environment, { fresh: true }), session)
    if (!target || !receivesStudioFeedback(target)) return { reason: 'unsupported-session' }
    return registry.environmentOf(sender)?.path === environment ? undefined : noEnvironment
  }

  /** Die Quelle aus der Datei des Prototyps; `undefined`, wenn sie fehlt oder sich nicht liest. */
  async function storedSource(environment: AbsolutePath, id: string) {
    const entry = prototypeEntry(id)
    const read = entry && (await files.readText(environment, entry))
    const parsed = !read || 'reason' in read ? undefined : readPrototypeText(read.text)
    return parsed && !('reason' in parsed) && parsed.kind === 'ok' ? { source: parsed.prototype.source } : undefined
  }

  async function resolveSource(id: string, sender: WindowConnection): Promise<ResolvedSource | Refused<'gone'>> {
    const environment = registry.environmentOf(sender)?.path
    const stored = environment && (await storedSource(environment, id))
    if (!environment || !stored) return { reason: 'gone' }
    const { source } = stored
    if (!source) return { kind: 'none' }
    if (source.kind === 'url') return { kind: 'url', url: sourceUrl(source) }
    const { root, where } = await sources.fileRoot(environment, id)
    return { kind: 'file', root, path: source.path, where }
  }

  return router.area(studio, {
    inventory: ({ environment }, sender) => {
      const root = registry.environmentOf(sender)?.path
      if (!root || root !== environment || !parts.studioInventory) return ''
      return JSON.stringify(publicInventory(parts.studioInventory(root)))
    },
    evidence: async ({ environment }, sender) => {
      const root = registry.environmentOf(sender)?.path
      const denied = { reason: 'unavailable' } as const
      if (!root || root !== environment) return denied
      const sources = await readModelEvidence(files, root)
      return registry.environmentOf(sender)?.path === root ? { sources } : denied
    },
    model: async ({ environment, command }, sender) => {
      const root = registry.environmentOf(sender)?.path
      if (!root || root !== environment) return JSON.stringify({ reason: 'unavailable' })
      const result = await productModel(files, parts.studioProfile, root)(command)
      return JSON.stringify(registry.environmentOf(sender)?.path === root ? result : { reason: 'unavailable' })
    },
    show: (_input, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment) watch.show(environment.path, sender)
    },
    // Ein neuer Prototyp ohne Quelle bekommt den Standard, eine geöffnete Datei und eine Dev-URL nicht
    // (D11, D37); das entscheidet nur der Hauptprozess.
    // Eine Fassung der Ideation bringt ihre Wahl mit, auch „Keins“ (D19).
    create: ({ id, name, source, designSystem: chosen }, sender) =>
      write(sender, async (environment) => {
        const link =
          chosen === undefined
            ? { link: await defaultLinkFor(files, environment, source) }
            : await chosenLinkFor(files, environment, source, chosen, guidanceOf)
        if ('reason' in link) return link
        const designSystem = link.link
        const createdAt = now().toISOString()
        return createPrototype(files, environment, {
          id,
          name,
          createdAt,
          source,
          ...(designSystem && { designSystem })
        })
      }),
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
          const refused = session && (await refusedSession(environment, session, sender))
          if (refused) return refused
          const outcome = assignments.assign(environment, id, session ?? undefined, expected)
          if (outcome !== 'assigned') return { reason: outcome }
          parts.assignmentChanges.changed(environment)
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

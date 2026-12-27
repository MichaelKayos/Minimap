import { policyFor } from '../../../../shared/sessions/log-policy'
import { searchTurns } from './search'
import { manageLogs } from './storage'
import { harnessDetailsWithContract } from '../../../../shared/plugins/harness-details/contract'
import { harnessDetails } from '../../../../shared/contract/harness-details'
import type { NativeSessions } from '../../../sessions'
import type { Settings } from '../../../settings'
import type { WindowRegistry } from '../../../ports/window-registry'
import type { CoreContext } from '../core-context'
import type { CoreFields } from '../core-fields'
import { defineMainPlugin } from '../define'
import { attachEvidence } from './evidence'
import { readTurns } from './turns'
interface HarnessCore {
  registry: Pick<WindowRegistry, 'environmentOf'>
  nativeSessions: Pick<
    NativeSessions,
    'relations' | 'retainRunLogs' | 'find' | 'runningCount' | 'saveLinks' | 'logBusy'
  >
  settings: Pick<Settings, 'get' | 'set'>
}
type Context = CoreContext<HarnessCore, Record<never, never>, typeof harnessDetailsWithContract>
export const harnessDetailsMain = defineMainPlugin(harnessDetailsWithContract, {
  // Schon der erste geöffnete Ordner aktiviert die Aufbewahrung, auch ohne Aufruf der Seite.
  contributes: { environmentOpened: () => ({ dispose: () => undefined }) },
  fields: {
    registry: { environmentOf: true },
    nativeSessions: {
      relations: true,
      retainRunLogs: true,
      find: true,
      runningCount: true,
      logBusy: true,
      saveLinks: true
    },
    settings: { get: true, set: true }
  } satisfies CoreFields<HarnessCore>,
  routes: (router, { core, own }: Context) => {
    function scope(sender: Parameters<WindowRegistry['environmentOf']>[0]) {
      const root = core.registry.environmentOf(sender)?.path
      if (!root) return
      const found = core.nativeSessions.relations(root)
      if ('reason' in found) return
      return { root, entries: found.value, current: () => core.registry.environmentOf(sender)?.path === root }
    }
    const policy = (root: string) => policyFor(core.settings.get('harnessRules'), root)
    own(core.nativeSessions.retainRunLogs(() => core.settings.get('alwaysSaveLogs'), policy))
    return {
      harnessDetails: router.area(harnessDetails, {
        storage: async (input, sender) => {
          const root = core.registry.environmentOf(sender)?.path
          if (!root) return { reason: 'missing' }
          const found = core.nativeSessions.relations(root)
          if ('reason' in found) return { reason: 'storage' }
          return manageLogs(core, found.value, root, input)
        },
        search: async (input, sender) => {
          const project = scope(sender)
          if (!project) return null
          const { root, entries } = project
          const results = await searchTurns(root, entries, input, policy(root))
          return project.current() ? results : null
        },
        turns: async (input, sender) => {
          const project = scope(sender)
          if (!project) return null
          const { root, entries } = project
          const snapshot = readTurns(entries, input)
          if (snapshot.detail) await attachEvidence(core.nativeSessions, root, entries, snapshot.detail, policy(root))
          return project.current() ? snapshot : null
        }
      })
    }
  }
})

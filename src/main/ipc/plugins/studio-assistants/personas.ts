import type { ResearchProfile } from '../../../ports/research-profile'
import { personas } from '../../../../shared/contract/personas'
import type { Disposable } from '../../../ports/disposable'
import type { EnvironmentFiles } from '../../../ports/environment-files'
import type { WindowRegistry } from '../../../ports/window-registry'
import {
  readEvidence,
  bindEvidence,
  validSources,
  listPersonas,
  savePersona,
  localDraft
} from '../../../studio-assistants'
import type { AppRouter } from '../../sender'

export function routePersonas(
  router: AppRouter,
  files: EnvironmentFiles,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  data: ResearchProfile
): Disposable {
  const unavailable = { reason: 'unavailable' } as const
  return router.area(personas, {
    list: ({ environment }, sender) => {
      const path = registry.environmentOf(sender)?.path
      return path && path === environment ? listPersonas(files, path) : unavailable
    },
    local: ({ environment, id, draft }, sender) => {
      const path = registry.environmentOf(sender)?.path
      if (!path || path !== environment) return unavailable
      return localDraft(data, path, id, draft)
    },
    evidence: ({ environment, id }, sender) => {
      const path = registry.environmentOf(sender)?.path
      return path && path === environment ? readEvidence(data, path, id) : unavailable
    },
    save: async ({ environment, profile, version, release, evidence }, sender) => {
      const path = registry.environmentOf(sender)?.path
      if (!path || path !== environment) return unavailable
      if (evidence && (!release || !validSources(data, path, profile.id, evidence)))
        return { reason: 'failed' } as const
      const result = await savePersona(files, path, profile, version, release)
      return bindEvidence(data, path, result, evidence)
    }
  })
}

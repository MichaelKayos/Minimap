/**
 * Die Vorschläge der Agenten für Autopiloten (workflows/78): Hier entsteht ihr Dienst, weil er wie die Auslöser die
 * laufenden Erweiterungen kennen muss; die Agenten-API bekommt ihn über `connectProposals`. Ein Fenster liest und
 * verwirft nur in seiner Umgebung; jede Änderung geht an alle ihre Fenster, keins kommt dafür nach vorn.
 */
import type { Language } from '../../../shared/i18n'
import { autopilotProposals as contract } from '../../../shared/contract/autopilot-proposals'
import { pathPlatformFor, sameFolder } from '../../../shared/path-containment'
import type { PromptTextId } from '../../../shared/prompts/texts/ids'
import type { AutopilotProposals } from '../../ports/autopilot-proposals'
import type { WindowRegistry } from '../../ports/window-registry'
import { publish } from '../../page/publish'
import { createAutopilotProposals } from '../../workflows'
import type { CoreContributions } from '../plugins/contributions'
import type { AppRouter } from '../sender'
import type { RunActors } from './workflow-runs'

type ServiceParts = Parameters<typeof createAutopilotProposals>[0]

/** Was `RouteDependencies` dafür bekommt. */
export interface AutopilotProposalDependencies {
  /** Gibt der Agenten-API den Dienst; ohne sie schlägt niemand etwas vor. */
  connectProposals?: ((service: AutopilotProposals) => void) | undefined
}

interface Parts extends AutopilotProposalDependencies {
  workflows: ServiceParts['data']
  files: ServiceParts['files']
  workflowCipher?: ServiceParts['cipher']
  workflowActors?: Pick<RunActors, 'agents' | 'unattended'> | undefined
  contributions?: Pick<CoreContributions, 'autopilotTemplates'> | undefined
  prompts: { filled(id: PromptTextId, language: Language): string }
  language: { chosenLanguage(): Language }
  platform: { id: string }
  registry: Pick<WindowRegistry, 'environmentOf' | 'environmentPages'>
}

export function routeAutopilotProposals(router: AppRouter, parts: Parts, accepts: ServiceParts['accepts']) {
  const { registry } = parts
  const platform = pathPlatformFor(parts.platform.id)
  const service = createAutopilotProposals({
    data: parts.workflows,
    files: parts.files,
    cipher: parts.workflowCipher,
    platform,
    opened: (given) =>
      registry.environmentPages().find(({ environment }) => sameFolder(environment.path, given, platform))?.environment
        .path ?? given,
    templates() {
      const language = parts.language.chosenLanguage()
      const text = (id: PromptTextId) => parts.prompts.filled(id, language)
      return (parts.contributions?.autopilotTemplates() ?? []).flatMap((of) => of(language, text))
    },
    agents: (environment) => parts.workflowActors?.agents?.(environment) ?? [],
    unattended: (environment, definitions) => parts.workflowActors?.unattended?.(environment, definitions) === true,
    accepts,
    changed(environment) {
      for (const { page, environment: shown } of registry.environmentPages())
        if (sameFolder(shown.path, environment, platform)) publish(page, contract.changed, service.list(shown.path))
    }
  })
  parts.connectProposals?.(service)
  return router.area(contract, {
    list: (_, sender) => {
      const environment = registry.environmentOf(sender)?.path
      return environment ? service.list(environment) : []
    },
    discard: (target, sender) => {
      const environment = registry.environmentOf(sender)?.path
      return environment ? service.discard(environment, target) : { reason: 'unavailable' as const }
    }
  })
}

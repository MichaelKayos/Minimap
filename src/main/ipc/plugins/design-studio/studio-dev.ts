/**
 * Anfragen des Dev-Browsers (agent-driven-interactions/61): die Antwort eines Fensters auf `studio-dev.show` und
 * der Einstieg des Nutzers. Das Ziel gilt nur in der Umgebung des Fensters und nur aus dem Studio-Register.
 * „Übernehmen“ einer neuen Fassung gilt nur dem Prüftab dieses Fensters (agent-driven-interactions/63).
 */
import { studioDev } from '../../../../shared/contract/studio-dev'
import type { CheckApprovals, DevViews, StudioSources, StudioTool } from '../../../studio'
import type { WindowRegistry } from '../../../ports/window-registry'
import type { AppRouter } from '../../sender'

/** Was die Route vom Studio-Werkzeug braucht. */
export interface StudioDevParts {
  devViews: Pick<DevViews, 'shown'>
  devSources: Pick<StudioSources, 'sessionTarget'>
  /** Ob der Agent der Session das Werkzeug hat (design-studio/24). */
  resultWay: StudioTool['resultWay']
  /** „Übernehmen“ der geprüften Fassung in die Nutzeransicht (agent-driven-interactions/63). */
  checks: Pick<CheckApprovals, 'adopt'>
}

export function routeStudioDev(
  router: AppRouter,
  tool: () => StudioDevParts,
  registry: Pick<WindowRegistry, 'environmentOf'>
) {
  return router.area(studioDev, {
    shown: ({ view, outcome }, sender) => tool().devViews.shown(sender, view, outcome),
    adopt: ({ prototypeId, version }, sender) => tool().checks.adopt(sender, prototypeId, version),
    target: async ({ session }, sender) => {
      const environment = registry.environmentOf(sender)?.path
      if (!environment) return { reason: 'no-environment' as const }
      const target = await tool().devSources.sessionTarget(environment, session)
      return 'reason' in target ? target : { ...target, via: tool().resultWay(session) }
    }
  })
}

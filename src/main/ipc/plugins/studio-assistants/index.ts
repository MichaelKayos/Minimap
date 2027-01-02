import { forAgents } from '../for-agents'
import type { CoreFields } from '../core-fields'
/**
 * Haupt-Teil der Assistenten des Studios (erweiterungen/31): Interviews, Ideen, Personas und Recherche-Pool mit ihren
 * Routen. Sie nutzen das Design-Studio (`uses` in den Daten), das vorher startet: Den Hash der Leitlinien ihrer
 * Fassungen bieten sie seinem Dienst an (`used['design-studio'].ideaGuidance`), solange sie laufen. Aus dem Kern nutzen sie den Dienst `assistants`, den sie mit dem
 * Workflow-Assistenten teilen (Entscheidung 2), die Recherche-Daten, die Dateien und die Fenster.
 *
 * Laufende Züge der Interviews und Teilaufgaben der Ideen sind laufende Arbeit (`running`, `./turns.ts`): Beenden und
 * Abschalten fragen vorher; abgeschaltet brechen sie ab.
 */
import { messages } from '../../../../shared/i18n/current'
import { studioAssistantsWithContract } from '../../../../shared/plugins/studio-assistants/contract'
import { isRecord } from '../../../../shared/util/as-object'
import type { Disposable } from '../../../ports/disposable'
import type { EnvironmentFiles } from '../../../ports/environment-files'
import type { ResearchProfile } from '../../../ports/research-profile'
import type { WindowRegistry } from '../../../ports/window-registry'
import type { GuidanceOf } from '../../../studio'
import { ideaGuidanceHash } from '../../../studio-assistants'
import type { CoreContext } from '../core-context'
import { defineMainPlugin } from '../define'
import { routeIdeation } from './ideation'
import { routeInterviews } from './interviews'
import { routePersonas } from './personas'
import { routeResearchPool } from './research-pool'
import { createTurns } from './turns'

/** Was der Teil aus dem Zusammenbau braucht (`core`); `routeAll` prüft beim Übersetzen, dass `RouteDependencies` es hat. */
interface AssistantsCore {
  /** Der Dienst `assistants` des Kerns (`routes/assistants.ts`), geteilt mit dem Workflow-Assistenten. */
  assistants: Omit<Parameters<typeof routeIdeation>[1], 'turns'>
  research: ResearchProfile
  files: EnvironmentFiles
  registry: Pick<WindowRegistry, 'environmentOf'>
}

/** Wo das Studio den Hash der Leitlinien annimmt (`ideaGuidance` seines Dienstes, `design-studio/guidance.ts`). */
interface GuidanceSlot {
  offer(of: GuidanceOf): Disposable
}

/**
 * Der Platz im Dienst des Studios, den die Assistenten über `used` bekommen. Ohne Import des Haupt-Teils des Studios
 * (eine Erweiterung importiert keine andere): Die Form steht hier und wird beim Start geprüft.
 */
function guidanceSlot(studio: unknown): GuidanceSlot | undefined {
  if (!isRecord(studio) || !isRecord(studio['ideaGuidance'])) return undefined
  const slot = studio['ideaGuidance']
  return typeof slot['offer'] === 'function' ? (slot as unknown as GuidanceSlot) : undefined
}

type Context = CoreContext<AssistantsCore, { readonly 'design-studio': unknown }, typeof studioAssistantsWithContract>

function provide({ own, used }: Context) {
  const guidance = guidanceSlot(used['design-studio'])
  if (guidance) own(guidance.offer(ideaGuidanceHash))
  return { turns: own(createTurns()) }
}

export const studioAssistantsMain = defineMainPlugin(studioAssistantsWithContract, {
  fields: {
    assistants: true,
    research: true,
    files: true,
    registry: { environmentOf: true }
  } satisfies CoreFields<AssistantsCore>,
  provides: provide,
  routes: (router, context, { provided }) => {
    const core = forAgents(context.core)
    const assistants = { ...forAgents(core.assistants), turns: provided.turns }
    return {
      interviews: routeInterviews(router, assistants, core.research),
      ideation: routeIdeation(router, assistants),
      personas: routePersonas(router, core.files, core.registry, core.research),
      researchPool: routeResearchPool(router, core.research, core.registry)
    }
  },
  contributes: {
    // Laufende Züge: Beenden und Abschalten fragen vorher (`runningWorkOf`).
    running: ({ provided }, root) => provided.turns.count(root),
    closing: (_own, count) => messages().studioAssistants.closing(count)
  }
})

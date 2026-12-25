/**
 * Der Anbieter eines Auftrags im Workflow (workflows/82): aus dem Register, nie aus einer Liste hier. Ein neu
 * registrierter Anbieter steht damit ohne Änderung an den Workflows zur Wahl.
 */
import { isFurtherAccount } from '../../shared/accounts/instance'
import type { AbsolutePath } from '../../shared/brands'
import type { StartableAgent } from '../../shared/contract/workflow-runs'
import { models } from '../../shared/new-session'
import { sameTarget } from '../../shared/provider-settings'
import type { ProviderTarget } from '../../shared/sessions/provider-target'
import type { WorkflowDefinition, WorkflowNode } from '../../shared/workflows/model'
import { taskEffect } from '../../shared/workflows/effects'
import { promptAgent, type PromptAgent } from '../../shared/workflows/prompt-agent'
import type { RouteDependencies } from '../ipc/routes/all'

type Parts = Pick<
  RouteDependencies,
  'providers' | 'preferences' | 'nativeSessions' | 'claudeReady' | 'directTerminalFor'
>

export function workflowAgents(parts: Parts) {
  const background = (target: ProviderTarget) =>
    target.kind === 'terminal' && parts.providers.resolve(target.instanceId)?.terminal?.strategy === 'background'

  /**
   * Ein direktes Terminal braucht einen Verlauf: Ohne ihn fände der Lauf seine Session nicht wieder. Die Kontoauswahl
   * des Projekts zählt hier nicht: Der Schritt wartet mit `account-off`, statt einen anderen Anbieter zu nehmen (D20).
   */
  function startable(environment: AbsolutePath, target: ProviderTarget) {
    if (target.kind === 'native') {
      const native = parts.providers.resolve(target.instanceId)?.native
      return !!native && parts.nativeSessions.canProbe(environment, native.id, { existing: true })
    }
    return background(target) ? parts.claudeReady.ready() : !!parts.directTerminalFor?.(target.instanceId)
  }
  /** Ob der Anbieter ohne Menschen startet und dabei Werkzeuge verweigern kann. */
  function alone(target: ProviderTarget) {
    const terminal = target.kind === 'terminal' && parts.providers.resolve(target.instanceId)?.terminal
    return !!terminal && terminal.strategy === 'background' && terminal.unattended === true
  }
  /** Claude steht einmal da und meint das Standardkonto des Ordners: Eine Workflow-Datei nennt nie ein Konto (Q15). */
  const list = (environment: AbsolutePath) =>
    parts.providers.targets().filter((target) => !isFurtherAccount(target.instanceId) && startable(environment, target))

  const offered = (environment: AbsolutePath) =>
    list(environment).map((target): StartableAgent => (alone(target) ? { ...target, unattended: true } : target))

  /** Ohne Angabe: der Anbieter, mit dem die Umgebung neue Sessions startet, sonst der erste, der starten kann. */
  function standard(environment: AbsolutePath, model: string | undefined) {
    const all = list(environment)
    // Ein Kurzname von Claude Code ohne Anbieter stammt aus einem Workflow von vor der Anbieterwahl.
    if (models.some((name) => name === model)) return all.find(background)
    const saved = parts.preferences.get(environment)
    const preferred = 'value' in saved ? (saved.value.folder ?? saved.value.primary) : undefined
    return all.find((target) => preferred && sameTarget(target, preferred)) ?? all.find(background) ?? all[0]
  }
  function resolve(environment: AbsolutePath, definition: WorkflowDefinition, node: WorkflowNode) {
    const agent = promptAgent(definition, node)
    if (!agent) return undefined
    const { provider } = agent
    if (!provider) return standard(environment, agent.model)
    return list(environment).find((target) => sameTarget(target, provider))
  }
  /** Modell und Aufwand kennt nur der Anbieter. Der native Start prüft sie selbst, ein leerer Wunsch passt immer. */
  async function accepts(
    { instanceId, kind }: ProviderTarget,
    { model, effort }: Pick<PromptAgent, 'model' | 'effort'>
  ) {
    if (kind === 'native' || (!model && !effort)) return true
    const offer = await parts.providers.offer({ instanceId, kind })
    if ('reason' in offer) return false
    const known = offer.value.options.models.filter(({ id }) => !model || id === model)
    return known.some(({ efforts }) => !effort || efforts.includes(effort))
  }
  /**
   * Ob jeder Agentenschritt ohne Menschen eine Session bekommt (workflows/74): Der Anbieter startet unbeaufsichtigt und
   * kann dabei Werkzeuge verweigern. Eine bestehende Session fragt immer erst einen Menschen.
   */
  function unattended(environment: AbsolutePath, definitions: readonly WorkflowDefinition[]) {
    return definitions.every((definition) =>
      definition.nodes.every((node) => {
        if (node.kind !== 'prompt') return true
        const effect = taskEffect(definition, node)
        if ('reason' in effect || effect.target !== 'new') return false
        const target = resolve(environment, definition, node)
        return !!target && alone(target)
      })
    )
  }
  return { list, offered, resolve, accepts, unattended }
}
export type WorkflowAgents = ReturnType<typeof workflowAgents>

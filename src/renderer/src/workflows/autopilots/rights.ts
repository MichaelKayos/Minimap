/** Was ein Autopilot ohne Rückfrage darf, in Worten (workflows/76): eine Zeile je Recht, gleiche nur einmal. */
import type { CalledWorkflow } from '../../../../shared/contract/workflow-runs'
import { sameJson } from '../../../../shared/interactions/canonical-json'
import { taskEffect, type EffectPlan } from '../../../../shared/workflows/effects'
import type { WorkflowDefinition } from '../../../../shared/workflows/model'
import { promptAgent } from '../../../../shared/workflows/prompt-agent'
import { gitOperations } from '../../../../shared/workflows/git'
import { isCoreName } from '../../../../shared/workflows/trigger-events'
import type { Messages } from '../../../../shared/i18n'
import { describeEvent } from '../event-names'
import { providerName } from '../../sessions/session-identity'
import { texts } from './texts'

type Permission = EffectPlan['permissions'][number]
/**
 * Ein gezeigtes Recht. `key` hat es erst, wenn Minimap den Plan der veröffentlichten Fassung kennt; `workflow` nennt den
 * aufgerufenen Workflow, der es braucht, `name` den Workflow, den das Recht `workflow` startet: Im Plan steht er als Kennung.
 */
export type ShownRight = Pick<Permission, 'right' | 'target' | 'level' | 'provider'> & {
  readonly key?: string
  readonly workflow?: string
  readonly name?: string
}
/** Was Minimap vor einem Start nennt: der eigene Plan und die Workflows, die er aufruft (workflows/64). */
interface LivePlan {
  readonly plan: EffectPlan
  readonly calls?: readonly CalledWorkflow[] | undefined
}

/** Alle Rechte eines Starts, auch die der aufgerufenen Workflows. */
export function liveRights({ plan, calls = [] }: LivePlan): ShownRight[] {
  const names = new Map(calls.map(({ plan: { id, version }, definition }) => [id + '@' + version, definition.name]))
  const named = (right: Permission): ShownRight => {
    const name = right.right === 'workflow' ? names.get(right.target) : undefined
    return { ...right, ...(name && { name }) }
  }
  return [
    ...plan.permissions.map(named),
    ...calls.flatMap(({ plan: called, definition }) =>
      called.permissions.map((right) => ({ ...named(right), workflow: definition.name }))
    )
  ]
}

const TASKS: readonly string[] = ['agent', 'prompt', 'human', 'service', 'call']

/**
 * Die Rechte einer Definition, die noch nicht im Projekt liegt, etwa einer Vorlage. Vor dem Einschalten vergleicht
 * `agreed` sie mit dem echten Plan.
 */
export function plannedRights(definition: WorkflowDefinition): ShownRight[] {
  return definition.nodes
    .filter(({ kind }) => TASKS.includes(kind))
    .flatMap((node): ShownRight[] => {
      const effect = taskEffect(definition, node)
      if ('reason' in effect) return []
      const { right, target, level, secretRefs } = effect
      const provider = right === 'prompt' && target === 'new' ? promptAgent(definition, node)?.provider : undefined
      return [
        { right, target, level, provider },
        ...secretRefs.map((name) => ({ right: 'secret' as const, target: name, level }))
      ]
    })
}

const seenAs = ({ right, target, level, provider, workflow }: ShownRight) => ({
  right,
  target,
  level,
  provider: provider ?? null,
  workflow: workflow ?? null
})
const same = (a: ShownRight, b: ShownRight) => sameJson(seenAs(a), seenAs(b))

/** Ob jedes Recht des Starts gezeigt war, so wie es ist. */
export function agreed(live: LivePlan, shown: readonly ShownRight[]): boolean {
  return liveRights(live).every((right) =>
    shown.some((seen) =>
      seen.key === undefined ? same(seen, right) : seen.key === right.key && seen.workflow === right.workflow
    )
  )
}

const bare = (agent: string) => agent.replace(/^agent:/, '')

function gitText(target: string, words: Messages['workflows']['service']): string {
  const [verb, ref = ''] = target.split(':')
  const operation = gitOperations.find((one) => one === verb)
  if (!operation) return target
  return ['HEAD', 'worktree'].includes(ref) ? words[operation] : `${words[operation]} · ${ref}`
}

function waitText(target: string, words: Messages['workflows']['monitor']['triggers']): string {
  if (target.startsWith('decision:')) return words.decision
  if (target === 'HEAD') return words.git
  return isCoreName(target) ? describeEvent(target, {}, {}) : target
}

/** Das Ziel in Worten. Im Plan bleibt es die Kennung: An ihr hängt die Freigabe. */
function targetText({ right, target, name }: ShownRight, { workflows }: Messages): string {
  if (right === 'workflow') return name ?? target
  if (right === 'message') return target === 'human:local' ? texts().you : bare(target)
  if (right === 'git') return gitText(target, workflows.service)
  return right === 'wait' ? waitText(target, workflows.monitor.triggers) : target
}

/** Eine Session: womit sie startet, dann je Fähigkeit eine Zeile. */
function promptLines({ target, level, provider }: ShownRight, { providerSettings: words }: Messages): string[] {
  const { session, prompt } = texts()
  const by = provider ? [providerName(provider.instanceId, words), words[provider.kind]] : []
  const [mode, name] = target.split(/:(.*)/s)
  const known = mode === 'named' && name ? [name] : []
  return [[mode === 'new' ? session.new : session.existing, ...known, ...by].join(' · '), ...prompt[level]]
}

function linesOf(shown: ShownRight, t: Messages): string[] {
  const { right, target, level } = shown
  if (right === 'prompt') return promptLines(shown, t)
  if (right === 'agent') return [`${texts().session.new} · ${bare(target)}`, ...texts().prompt[level]]
  return [texts().does[right](targetText(shown, t))]
}

export function rightTexts(rights: readonly ShownRight[], t: Messages): string[] {
  const lines = rights.flatMap((shown) =>
    linesOf(shown, t).map((line) => (shown.workflow ? `${shown.workflow} · ${line}` : line))
  )
  return [...new Set(lines)]
}

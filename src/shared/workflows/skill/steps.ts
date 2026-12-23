import { limitItems } from './sections'
import { decisionFields } from '../decision'
import type { WorkflowNode } from '../model'
import { longText, serviceLines } from './actions'
import type { PlannedStep } from './plan'
import { condition, field, skillLine, stepList, targetPhrase } from './phrases'
import { taskSettings, type SkillTaskSettings } from './read'
import { code, inline, quote } from './text'
import type { Render } from './types'

const TASKS = new Set<WorkflowNode['kind']>(['human', 'prompt', 'agent', 'service', 'call', 'subprocess'])

function role(r: Render, node: WorkflowNode): string | undefined {
  const lane = r.doc.lanes.find((l) => l.id === node.laneId)
  const address = (node.kind === 'agent' ? node.agentId : undefined) ?? lane?.suggestedAgentId
  return address ? r.t.role(code(address.replace(/^agent:/, ''))) : undefined
}

function limits(r: Render, settings: SkillTaskSettings): string | undefined {
  const items = limitItems(r, settings)
  return items.length ? r.t.stepLimits(items.join('; ')) : undefined
}

function after(r: Render, settings: SkillTaskSettings): string | undefined {
  const numbers = settings.dependsOn.flatMap((id) => r.plan.numberOf(id) ?? [])
  return numbers.length ? r.t.after(stepList(r, numbers)) : undefined
}

function marker(r: Render, step: PlannedStep): string | undefined {
  if (step.reach === 'error') return r.t.onlyOnError
  if (step.reach === 'cancel') return r.t.onlyOnCancel
  return step.reach === 'other' ? r.t.onlyReferenced : undefined
}

function references(r: Render, node: WorkflowNode, settings: SkillTaskSettings): string[] {
  const lines: string[] = []
  if (settings.skill) {
    r.note({ kind: 'skill', elementId: node.id, skill: settings.skill })
    lines.push(skillLine(r, settings.skill))
  }
  if (settings.file) {
    r.note({ kind: 'file', elementId: node.id, path: settings.file })
    lines.push(r.t.read(code(settings.file)))
  }
  return lines
}

function list(title: string, items: string[]): string[] {
  return items.length ? [title + '\n\n' + items.map((item) => '- ' + item).join('\n')] : []
}

function dataLines(r: Render, node: WorkflowNode, settings: SkillTaskSettings): string[] {
  const inputs = settings.inputs.map((item) =>
    item.binding ? r.t.bound(code(item.name), code(item.binding)) : field(r, item)
  )
  const outputs =
    node.kind === 'human' ? [] : settings.outputs.map((item) => field(r, { ...item, name: node.id + '.' + item.name }))
  return [...list(r.t.stepInputs, inputs), ...list(r.t.outputs, outputs)]
}

/** Teilaufgaben in Reihenfolge der Abhängigkeiten, als k.1, k.2 … mit „nach k.1“. */
function taskList(r: Render, number: number, settings: SkillTaskSettings): string[] {
  const items = settings.taskList
  if (!items.length) return []
  const labels = new Map(items.map((item, i) => [item.id, number + '.' + (i + 1)]))
  const rows = items.map((item) => {
    const deps = item.dependsOn.flatMap((id) => labels.get(id) ?? [])
    const label = labels.get(item.id) + ' ' + code(item.id)
    return deps.length ? label + ' (' + r.t.itemAfter(r.t.and(deps)) + ')' : label
  })
  const parallel = [r.t.parallelItems, settings.maxParallel ? r.t.maxParallel(settings.maxParallel) : '']
  return [...list(r.t.taskList, rows), parallel.filter(Boolean).join(' ')]
}

/** „Halte an und frage“ mit genau den Antworten des Modells (S22): annehmen, ablehnen, überarbeiten. */
function humanLines(r: Render, step: PlannedStep, settings: SkillTaskSettings): string[] {
  const { node, number } = step
  if (settings.wait) return [r.t.wait(waitEvent(r, settings.wait))]
  const lines = [r.t.ask]
  if (settings.prompt) lines.push(longText(r, node, settings.prompt, 'quote'))
  const fields = (decisionFields(node) ?? []).map((item) => field(r, { ...item, name: node.id + '.' + item.name }))
  lines.push(...list(r.t.askFields, fields))
  const earlier = r.plan.steps.filter(
    (s) => s.number < number && s.node.parentId === node.parentId && TASKS.has(s.node.kind)
  )
  const answers = [r.t.accept, r.t.reject]
  if (earlier.length) answers.push(r.t.revise(r.t.or(earlier.map((s) => String(s.number)))))
  lines.push(...list(r.t.answers, answers))
  const next = r.plan.exits(node)[0]
  const target = next && r.plan.target(next)
  if (target?.kind === 'step' && r.plan.steps[target.number - 1]?.node.kind === 'exclusive')
    lines.push(r.t.decidesNext(target.number))
  return lines
}

function waitEvent(r: Render, wait: NonNullable<SkillTaskSettings['wait']>): string {
  if (wait.kind === 'timer') return r.t.events.timer(wait.minutes)
  if (wait.kind === 'git') return r.t.events.git
  if (wait.kind === 'event') return r.t.events.event(code(wait.event))
  if (wait.kind === 'decision') return r.t.events.decision(code(wait.interactionId))
  return r.t.events[wait.kind](code(wait.path))
}

function bodyLines(r: Render, step: PlannedStep, settings: SkillTaskSettings): string[] {
  const { node } = step
  switch (node.kind) {
    case 'prompt':
    case 'agent':
      if (!settings.prompt) return []
      return r.references.has(node.id)
        ? [longText(r, node, settings.prompt, 'quote')]
        : [r.t.instruction, longText(r, node, settings.prompt, 'quote')]
    case 'human':
      return humanLines(r, step, settings)
    case 'service':
    case 'call':
      return serviceLines(r, node, settings)
    case 'subprocess': {
      const part = r.plan.part(node.id)
      return [part ? r.t.part(part.first, part.last) : r.t.emptyPart]
    }
    case 'start':
    case 'end':
    case 'exclusive':
    case 'parallel':
      return []
  }
}

/** Wie es weitergeht: ein Ziel, eine Entscheidung mit ausgeschriebenen Bedingungen oder parallele Zweige. */
function nextLines(r: Render, node: WorkflowNode): string[] {
  const exits = r.plan.exits(node)
  if (node.kind === 'parallel' && exits.length > 1) {
    const heads = exits.flatMap((flow) => {
      const target = r.plan.target(flow)
      return target.kind === 'step' ? [target.number] : []
    })
    return [r.t.parallel(stepList(r, heads))]
  }
  if (exits.length > 1 || exits[0]?.condition !== undefined) {
    const ordered = [
      ...exits.filter((f) => f.condition !== undefined),
      ...exits.filter((f) => f.condition === undefined)
    ]
    const rows = ordered.map((flow) => {
      const then = targetPhrase(r, r.plan.target(flow))
      return flow.condition === undefined ? r.t.otherwise(then) : r.t.when(condition(r, flow.condition), then)
    })
    return list(r.t.decide, rows)
  }
  const exit = exits[0]
  const then = exit
    ? targetPhrase(r, r.plan.target(exit))
    : targetPhrase(r, { kind: 'end', parentId: node.parentId, back: false })
  return [node.kind === 'subprocess' ? r.t.afterPart + ' ' + then : then]
}

function title(r: Render, node: WorkflowNode): string {
  return node.name?.trim() ? inline(node.name) : r.t.kinds[node.kind]
}

/** Ein Schritt als eigener Abschnitt; Absätze durch Leerzeilen getrennt. */
export function renderStep(r: Render, step: PlannedStep): string {
  const { node } = step
  const settings = taskSettings(node)
  for (const setting of ['model', 'effort'] as const)
    if (settings[setting] !== undefined) r.note({ kind: 'dropped', elementId: node.id, setting })
  const blocks = [
    '### ' + step.number + '. ' + title(r, node),
    marker(r, step),
    role(r, node),
    after(r, settings),
    limits(r, settings),
    settings.description?.trim() ? quote(settings.description) : undefined,
    ...bodyLines(r, step, settings),
    ...references(r, node, settings),
    ...dataLines(r, node, settings),
    ...taskList(r, step.number, settings),
    ...nextLines(r, node)
  ]
  return blocks.filter((block): block is string => !!block).join('\n\n')
}

import * as v from 'valibot'
import { FILE_REASONS } from '../../../shared/file-problem'
import type { WorkflowListing, LibraryProblem } from '../../../shared/contract/workflows'
import { calls, requirements, portable } from '../../../shared/workflows/portable'
import type { Messages } from '../../../shared/i18n'
import type { WorkflowDefinition, WorkflowNode } from '../../../shared/workflows/model'
import { isFolderName } from '../../../shared/workflow/write-plan'
import { fileProblemMessage } from '../errors/readable-error'

export type Entry = WorkflowListing['items'][number]
export type LibraryFilter = 'active' | 'published' | 'draft' | 'archived'
export type LibraryAction =
  | 'menu'
  | 'create'
  | 'rename'
  | 'copy'
  | 'restore'
  | 'publish'
  | 'compare'
  | 'archive'
  | 'remove'
type Labels = Messages['workflows']['library']

export function filteredEntries(items: Entry[], query: string, filter: LibraryFilter) {
  const q = query.trim().toLowerCase()
  return items.filter((item) => {
    if (item.archived !== (filter === 'archived')) return false
    if (filter === 'draft' && item.version) return false
    if (filter === 'published' && !item.version) return false
    return [item.name, item.file, item.version].some((s) => s?.toLowerCase().includes(q))
  })
}

export function workflowFile(title: string) {
  const name = title.trim()
  const file = name + '.bpmn'
  return name && isFolderName(file) && !file.toLowerCase().endsWith('.published.bpmn') ? file : undefined
}

const line = (from: string, to: string) => ({ id: from + '-' + to, sourceId: from, targetId: to })
function event(kind: 'start' | 'end', x: number): WorkflowNode {
  return { kind, id: kind, x, y: 17, width: 52, height: 52 }
}

type Step = Labels['examples'][number]['steps'][number]

/** Dienstschritte tragen nur Platzhalter, die der Nutzer vor dem Veröffentlichen ersetzt. */
function settings(step: Step, human: boolean): Record<string, unknown> {
  if (typeof step === 'string') return { completion: 'confirmation', ...(!human && { prompt: step }) }
  if (step.command) return { completion: 'command', action: { kind: 'command', target: step.command } }
  if (step.answers)
    return { completion: 'confirmation', humanFields: [{ name: 'answers', type: 'string', required: true }] }
  return { completion: 'confirmation', prompt: step.prompt ?? step.name }
}

function kindOf(step: Step, human: boolean) {
  if (typeof step === 'string') return human ? 'human' : 'prompt'
  if (step.command) return 'service'
  return step.answers ? 'human' : 'prompt'
}

function task(id: string, step: Step, x: number, y: number, human: boolean): WorkflowNode {
  const kind = kindOf(step, human)
  const name = typeof step === 'string' ? step : step.name
  return { id, kind, x, y, width: 168, height: 86, name, settings: settings(step, human) }
}

function humanStep(index: number, i: number, count: number) {
  return i === count - 1 || (index === 0 && i === 1) || (index === 4 && i === 2)
}

/** Jede Vorlage beginnt manuell. Auch eine Promptaufgabe wartet auf die Bestätigung. */
function example(name: string, steps: Step[], index: number): WorkflowDefinition {
  const nodes: WorkflowNode[] = [event('start', 0)]
  const flows: WorkflowDefinition['flows'] = []
  const review = index === 2
  let x = 108
  let previous = 'start'
  for (const [i, step] of steps.entries()) {
    const id = 'task-' + i
    const human = humanStep(index, i, steps.length)
    if (review && i === 1) {
      nodes.push({ id: 'split', kind: 'parallel', x, y: 11, width: 64, height: 64 })
      flows.push(line(previous, 'split'))
      previous = 'split'
      x += 116
    }
    const y = review ? ([0, -76, 76][i] ?? 0) : 0
    const parallel = y !== 0
    nodes.push(task(id, step, x, y, human))
    flows.push(line(previous, id))
    if (parallel && i === 1) continue
    x += 216
    previous = id
    if (parallel) {
      nodes.push({ id: 'join', kind: 'parallel', x, y: 11, width: 64, height: 64 })
      flows.push(line('task-1', 'join'), line(id, 'join'))
      previous = 'join'
      x += 116
    }
  }
  nodes.push(event('end', x))
  flows.push(line(previous, 'end'))
  return { id: 'template-' + index, name, nodes, flows, lanes: [] }
}

export function libraryTemplates(labels: Labels) {
  return labels.examples.map(({ name, steps }, index) => example(name, steps, index))
}

export function comparison(input: WorkflowDefinition) {
  const doc = portable(input) ?? {
    ...input,
    settings: undefined,
    nodes: input.nodes.map((n) => ({ ...n, settings: undefined }))
  }
  function values(key: string) {
    return [doc, ...doc.nodes]
      .flatMap((item) => {
        const value = item.settings?.[key]
        return value === undefined ? [] : [item.id + ' · ' + JSON.stringify(value)]
      })
      .join('\n')
  }
  return {
    settings: JSON.stringify(doc.settings ?? {}, null, 2),
    inputs: [values('startFields'), values('humanFields'), values('inputs')].filter(Boolean).join('\n'),
    outputs: values('outputs'),
    rights: values('rights'),
    rules: values('completion'),
    requirements: JSON.stringify([...requirements(doc), ...calls(doc)], null, 2) + '\n' + values('dependsOn'),
    nodes: doc.nodes.map((n) => JSON.stringify(n, null, 2)).join('\n'),
    flows: doc.flows.map((f) => f.sourceId + ' → ' + f.targetId + (f.condition ? ' · ' + f.condition : '')).join('\n')
  }
}

const fileReason = v.picklist(FILE_REASONS)
export function libraryError(problem: LibraryProblem, t: Labels) {
  const { reason, entry } = problem
  if (reason === 'exists') return t.exists
  if (reason === 'changed') return t.change
  if (v.is(fileReason, reason)) return fileProblemMessage({ reason, entry })
  const labels = {
    mapping: t.mapping,
    activation: t.activation,
    sensitive: t.sensitive,
    binding: t.binding,
    referenced: t.referenced,
    invalid: t.invalid,
    xml: t.invalid,
    unsupported: t.invalid,
    integrity: t.invalid,
    conflict: t.change,
    immutable: t.failed,
    archived: t.failed
  }
  return labels[reason]
}

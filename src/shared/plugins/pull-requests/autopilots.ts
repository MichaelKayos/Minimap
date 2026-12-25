/**
 * Die Vorlagen „Umsetzen“, „Review“ und „Retro“ (workflows/77): je Phase eines Pull Requests ein Autopilot mit einem
 * Agentenschritt, der durch geprüfte Bedingungen endet. Gekoppelt sind sie nur über GitHub: „Umsetzen“ nimmt den
 * Entwurfsstatus weg, das startet „Review“; den Merge macht ein Mensch, er startet „Retro“. Der Auftrag bekommt nur
 * Nummer und Branch als Werte, nie Text aus dem Pull Request.
 *
 * Lädt erst mit der Ansicht der Autopiloten, nicht mit dem Einstieg.
 */
import * as v from 'valibot'
import { pullRequestAutopilots as de } from '../../i18n/de/pull-request-autopilots'
import { pullRequestAutopilots as en } from '../../i18n/en/pull-request-autopilots'
import type { PromptTextId } from '../../prompts/texts/ids'
import { DONE_LABEL } from '../../pr-labels'
import { labelName } from '../../pull-request-watch'
import type { AutopilotTemplate, AutopilotTemplatesOf } from '../../workflows/autopilot-template'
import type { Fact } from '../../workflows/facts'
import type { WorkflowDefinition } from '../../workflows/model'
import type { Trigger } from '../../workflows/triggers'

type EventTrigger = Extract<Trigger, { kind: 'event' }>

interface Phase {
  readonly key: keyof typeof de
  readonly trigger: Pick<EventTrigger, 'event' | 'where'>
  /** Je Eingabe des Laufs das Feld des Ereignisses. */
  readonly inputs: Readonly<Record<string, string>>
  readonly text: PromptTextId
  /** Die Frist in Minuten; danach braucht der Lauf einen Menschen. */
  readonly minutes: number
  readonly conditions: readonly Fact[]
}

const READY = v.parse(labelName, 'ready-for-dev')
const DONE = v.parse(labelName, DONE_LABEL)

const PHASES: readonly Phase[] = [
  {
    key: 'implement',
    trigger: { event: 'pull-requests.label-added', where: { label: READY } },
    inputs: { pr: 'number', branch: 'branch' },
    text: 'autopilot.implement',
    minutes: 480,
    conditions: [{ kind: 'checks-passed' }, { kind: 'draft', draft: false }]
  },
  {
    // Ohne „Review abgegeben“: Am eigenen Pull Request lässt GitHub keine Freigabe zu.
    key: 'review',
    trigger: { event: 'pull-requests.ready-for-review' },
    inputs: { pr: 'number', branch: 'branch' },
    text: 'autopilot.review',
    minutes: 240,
    conditions: [
      { kind: 'label', label: DONE, fresh: true },
      { kind: 'draft', draft: false },
      { kind: 'checks-passed' }
    ]
  },
  {
    key: 'retro',
    trigger: { event: 'pull-requests.merged' },
    inputs: { pr: 'number', base: 'base' },
    text: 'autopilot.retro',
    minutes: 120,
    conditions: [{ kind: 'opened', branch: 'retro/pr-{{start.pr}}', draft: true }]
  }
]

const box = { y: 80, width: 160, height: 80 }

function definitionOf({ trigger, inputs, minutes, conditions }: Phase, name: string, prompt: string) {
  const pull = conditions.some(({ kind }) => kind !== 'opened') ? { pull: '{{start.pr}}' } : {}
  const completion = { kind: 'facts', ...pull, minutes, conditions }
  return {
    id: 'template',
    name,
    settings: { startFields: Object.keys(inputs).map((field) => ({ name: field, type: 'string', required: true })) },
    nodes: [
      { ...box, id: 'start', kind: 'start', x: 40, settings: { trigger: { kind: 'event', ...trigger, inputs } } },
      {
        ...box,
        id: 'job',
        kind: 'prompt',
        name,
        x: 280,
        settings: { prompt, rights: 'workspace', session: 'new', completion }
      },
      { ...box, id: 'end', kind: 'end', x: 520 }
    ],
    lanes: [],
    flows: [
      { id: 'to-job', sourceId: 'start', targetId: 'job' },
      { id: 'to-end', sourceId: 'job', targetId: 'end' }
    ]
  } satisfies WorkflowDefinition
}

export const autopilotTemplates: AutopilotTemplatesOf = (language, text) =>
  PHASES.map((phase): AutopilotTemplate => {
    const name = { de, en }[language][phase.key]
    return { id: phase.key, name, definition: definitionOf(phase, name, text(phase.text)) }
  })

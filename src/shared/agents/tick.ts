/**
 * Der Takt des Mini-Brains (agents-actors-and-personas/71, E152, Spike 70): eine reine Funktion. Derselbe Stand und
 * dasselbe Ereignis ergeben dasselbe Ergebnis; Wirkungen sind Daten, ausgeführt werden sie in
 * `src/main/agents/runtime.ts`. Ob der Agent überhaupt handeln darf (Aktivierung), prüft die Laufzeit vor dem Takt.
 *
 * - **Von oben, jeden Takt:** Es gibt keinen Zeiger im Baum. Ein Knoten mit Wirkung sucht die Quittung unter seinem
 *   Schlüssel: keine → planen und `running`; offen → `running`; da → `success` oder `failure`. So läuft „Ansicht lesen,
 *   dann antworten“ über zwei Takte, und dieselbe Nachricht löst nie eine zweite Antwort oder einen zweiten Gedanken aus.
 * - **Schlüssel einer Wirkung:** `<Kennung des Knotens>:<Nachricht>`.
 * - **Gegenstand:** Eine Bedingung bindet die Nachricht, auf die sie zutrifft, für die folgenden Knoten ihres Astes:
 *   `message-unanswered` die älteste unbeantwortete, `thought-ended` die des beendeten Gedankens.
 * - **Ein Gedanke je Chat** (E41): Läuft einer, plant `think` nichts und meldet `running`; die Nachricht bleibt
 *   vorgemerkt.
 */
import type { AgentPredicate, AgentStep } from '../contract/minimap-agents'
import type { BehaviorNode, ReplyTemplate } from './model'
import { applyInput, type AgentInput, type ChatWorld, type PlannedEffect, type World } from './world'

type Status = 'success' | 'failure' | 'running'

interface AgentTick {
  /** Was ausgeführt werden soll. */
  effects: PlannedEffect[]
  /** Die Schritte des Astes, der entschied, für „Warum?“. */
  steps: AgentStep[]
}

interface Evaluation {
  readonly input: AgentInput
  readonly brain: boolean
  readonly chat: ChatWorld
  readonly effects: PlannedEffect[]
  steps: AgentStep[]
  /** Die Nachricht, um die es im laufenden Ast geht. */
  subject: string | undefined
}

/** Der älteste beendete Gedanke, zu dem noch keine Antwort beschlossen ist. */
const endedThought = ({ chat }: Evaluation) =>
  chat.thoughts.find((thought) => thought.state === 'ended' && !thought.delivered)

/** Je Prädikat: ob es gilt, und die Nachricht, die es bindet. */
const tests: Readonly<Record<AgentPredicate, (e: Evaluation) => { holds: boolean; subject?: string | undefined }>> = {
  'message-received': ({ input }) =>
    input.type === 'message' ? { holds: true, subject: input.message } : { holds: false },
  'message-unanswered': ({ chat }) => {
    const message = chat.messages.find(({ state }) => state === 'unanswered')
    return { holds: !!message, subject: message?.id }
  },
  'brain-connected': ({ brain }) => ({ holds: brain }),
  'thought-ended': (e) => {
    const thought = endedThought(e)
    return { holds: !!thought, subject: thought?.message }
  },
  'thought-succeeded': (e) => {
    const thought = endedThought(e)
    return { holds: thought?.answer !== undefined && thought.fault === undefined, subject: thought?.message }
  }
}

function fact(node: Extract<BehaviorNode, { type: 'fact' }>, e: Evaluation): Status {
  const { holds, subject } = tests[node.predicate](e)
  e.steps.push({ kind: 'fact', predicate: node.predicate, holds })
  if (holds && !node.negate && subject !== undefined) e.subject = subject
  return holds === !node.negate ? 'success' : 'failure'
}

/** Die zuletzt gelesene Ansicht zu dieser Nachricht. */
const viewOf = ({ chat, subject }: Evaluation) =>
  Object.values(chat.receipts).find(({ effect, value }) => effect.message === subject && value !== undefined)?.value

function plan(e: Evaluation, effect: PlannedEffect): 'running' {
  e.effects.push(effect)
  return 'running'
}

/** Eine Antwort braucht, was ihre Vorlage nennt; fehlt es, scheitert der Knoten statt leer zu antworten. */
function reply(template: ReplyTemplate, effectId: string, message: string, e: Evaluation): Status {
  const thought = endedThought(e)
  const view = viewOf(e)
  if (template === 'view-and-offer' && view === undefined) return 'failure'
  if (template === 'answer' && thought?.answer === undefined) return 'failure'
  if (template === 'thought-failed' && thought?.fault === undefined) return 'failure'
  plan(e, {
    kind: 'write-reply',
    effectId,
    message,
    template,
    ...(thought && { thought: thought.effectId }),
    ...(template === 'view-and-offer' && { view })
  })
  // Ab dem Beschluss gilt die Nachricht als erledigt; die Zustellung steht im Quittungsbuch.
  return 'success'
}

function think(effectId: string, message: string, e: Evaluation): Status {
  if (!e.brain) return 'failure'
  if (e.chat.thoughts.some(({ state }) => state === 'running')) return 'running'
  const view = viewOf(e)
  return plan(e, { kind: 'start-thought', effectId, message, ...(view !== undefined && { view }) })
}

function act(node: Extract<BehaviorNode, { id: string }>, e: Evaluation): Status {
  if (e.subject === undefined) return 'failure'
  const effectId = `${node.id}:${e.subject}`
  const receipt = e.chat.receipts[effectId]
  if (receipt) {
    if (receipt.state === 'failed') return 'failure'
    return receipt.state === 'ok' || node.type === 'reply' ? 'success' : 'running'
  }
  if (node.type === 'read')
    return plan(e, { kind: 'api-read', effectId, message: e.subject, operation: node.operation })
  return node.type === 'think' ? think(effectId, e.subject, e) : reply(node.template, effectId, e.subject, e)
}

function evaluate(node: BehaviorNode, e: Evaluation): Status {
  if (node.type === 'fact') return fact(node, e)
  if ('children' in node) {
    // Ein Selector nimmt das erste Kind, das nicht scheitert, eine Sequenz endet am ersten, das nicht gelingt.
    const passOn: Status = node.type === 'selector' ? 'failure' : 'success'
    for (const child of node.children) {
      const status = evaluate(child, e)
      if (status !== passOn) return status
    }
    return passOn
  }
  const status = node.type === 'wait' ? 'success' : act(node, e)
  e.steps.push({ kind: 'action', action: node.type, status })
  return status
}

/** Ein Takt über den Chat, um den es in `input` geht. Weder `world` noch `input` ändern sich. */
export function tick(behavior: BehaviorNode, world: World, input: AgentInput): AgentTick {
  const next = applyInput(world, input)
  const chat = next.chats[input.chat]
  if (!chat) return { effects: [], steps: [] }
  const e: Evaluation = { input, brain: next.brain, chat, effects: [], steps: [], subject: undefined }
  // „Warum?“ zeigt nur den Ast, der entschied: Vor jedem Ast der Wurzel beginnen die Schritte neu.
  const branches = behavior.type === 'selector' ? behavior.children : [behavior]
  for (const branch of branches) {
    e.steps = []
    e.subject = undefined
    if (evaluate(branch, e) !== 'failure') break
  }
  return { effects: e.effects, steps: e.steps }
}

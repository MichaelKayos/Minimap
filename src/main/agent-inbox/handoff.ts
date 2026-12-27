import type { InboxMessage } from '../../shared/agent-inbox/model'
import { messagesFor } from '../../shared/i18n'

type Section = 'goal' | 'source' | 'decisions' | 'artifacts' | 'questions' | 'nextStep'

const de = messagesFor('de').agentMessages.handoffHeadings
const en = messagesFor('en').agentMessages.handoffHeadings
const headings: Readonly<Record<string, Section>> = {
  [de.goal.toLowerCase()]: 'goal',
  [en.goal.toLowerCase()]: 'goal',
  [de.source.toLowerCase()]: 'source',
  [en.source.toLowerCase()]: 'source',
  [de.decisions.toLowerCase()]: 'decisions',
  [en.decisions.toLowerCase()]: 'decisions',
  [de.context.toLowerCase()]: 'decisions',
  [en.context.toLowerCase()]: 'decisions',
  [de.artifacts.toLowerCase()]: 'artifacts',
  [en.artifacts.toLowerCase()]: 'artifacts',
  [de.questions.toLowerCase()]: 'questions',
  [en.questions.toLowerCase()]: 'questions',
  [de.nextStep.toLowerCase()]: 'nextStep',
  [en.nextStep.toLowerCase()]: 'nextStep'
}
const required: readonly Section[] = ['goal', 'decisions', 'artifacts', 'questions', 'nextStep']

type HandoffContent = Pick<InboxMessage, 'body' | 'replyTo' | 'references'>

/** Die Datei trägt die Abschnitte im Markdown; ihre Quelle kann auch ein typisierter Verweis sein. */
export function completeHandoff({ body, replyTo, references }: HandoffContent): boolean {
  const sections = sectionsIn(body)
  return (
    sections !== undefined &&
    required.every((section) => sections.get(section)) &&
    (replyTo !== null || references.length !== 0 || sections.get('source') === true)
  )
}

function sectionsIn(body: string): Map<Section, boolean> | undefined {
  const sections = new Map<Section, boolean>()
  let current: Section | undefined
  for (const line of markdownLines(body)) {
    const heading = /^##[ \t]+(.+?)\s*$/u
      .exec(line)?.[1]
      ?.replace(/[ \t]+#+$/, '')
      .toLowerCase()
    if (heading) {
      current = Object.hasOwn(headings, heading) ? headings[heading] : undefined
      if (!current) continue
      if (sections.has(current)) return undefined
      sections.set(current, false)
    } else if (current && line.trim()) {
      sections.set(current, true)
    }
  }
  return sections
}

function* markdownLines(body: string): Iterable<string> {
  let fence: string | undefined
  for (const line of body.split(/\r?\n/)) {
    const marker = /^ {0,3}(\x60{3,}|~{3,})(.*)$/.exec(line)
    if (fence) {
      if (marker?.[1]?.startsWith(fence) && !marker[2]?.trim()) fence = undefined
    } else if (marker?.[1]) {
      fence = marker[1]
    } else {
      yield line
    }
  }
}

/**
 * Der Prompt eines Gedankens des mitgelieferten Agenten (agents-actors-and-personas/71): Rahmen und Abschnittsnamen aus
 * dem Katalog (`agent.*`), dahinter die Ansicht des Menschen, der bisherige Chat und die neue Nachricht. Alles hinter
 * den Namen sind Daten: Es wird nie nach Platzhaltern gelesen und je Abschnitt gekürzt (`clip`).
 */
import { clip } from './clip'
import type { PromptTextOf } from './text-of'

/** Eine frühere Nachricht des Menschen und was der Agent darauf schrieb. */
export interface ThoughtTurn {
  readonly message: string
  readonly reply?: string | undefined
}

interface ThoughtParts {
  readonly message: string
  readonly view?: string | undefined
  readonly history: readonly ThoughtTurn[]
}

const VIEW_BYTES = 8 * 1024
const HISTORY_BYTES = 16 * 1024
const MESSAGE_BYTES = 48 * 1024
const bytes = (text: string, limit: number) => clip(text, limit, 'bytes')

export function thoughtPrompt({ message, view, history }: ThoughtParts, text: PromptTextOf): string {
  const section = (id: Parameters<PromptTextOf>[0], body: string) => (body ? `${text(id)}\n${body}` : '')
  const earlier = history.map((turn) => [turn.message, turn.reply].filter(Boolean).join('\n\n')).join('\n\n')
  return [
    text('agent.frame'),
    section('agent.section.view', bytes(view ?? '', VIEW_BYTES)),
    section('agent.section.history', bytes(earlier, HISTORY_BYTES)),
    section('agent.section.message', bytes(message, MESSAGE_BYTES))
  ]
    .filter(Boolean)
    .join('\n\n')
}

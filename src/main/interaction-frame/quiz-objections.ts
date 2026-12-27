/**
 * Widerspruch gegen Lösung oder Beleg einer Quizaufgabe (agent-driven-interactions/32): nur aus dem Fenster, das das
 * Quiz zeigt, für die Fassung, die es zeigt, und nur zu einer Aufgabe, deren Lösung der Rahmen dort schon zeigt.
 * Erst die Bestätigung im Baustein ruft das; es ergibt `request` mit `action: quiz_objection` über den Controller
 * (`quiz-objection.ts`). Die Frage bleibt offen, der Versuch bleibt lokal.
 */
import type { InteractionId } from '../../shared/interactions/ids'
import { finalReason, type Interaction } from '../../shared/interactions/interaction'
import { objectionSubmission, type FrameObjection } from '../../shared/interactions/quiz-objection'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import type { StoredController } from '../interaction-mcp'
import { quizOf, revealedIn, type createQuizRuns } from './quiz-runs'

/** Die Schritte des Rahmens, die ein Widerspruch braucht (`frame.ts`). */
interface FrameSteps<Owner, Item> {
  claimBlock(owner: Owner, id: InteractionId): void
  shownTo(owner: Owner, id: InteractionId, version: number): Interaction | Refusal
  itemAfter(owner: Owner, id: InteractionId): Item | Refusal
}

type Runs = Pick<ReturnType<typeof createQuizRuns>, 'viewOf' | 'flush'>

export function createQuizObjections(controller: Pick<StoredController, 'submit'>, runs: Runs, now: () => number) {
  return <Owner, Item>(frame: FrameSteps<Owner, Item>) =>
    (owner: Owner, id: InteractionId, input: FrameObjection): Item | Refusal => {
      frame.claimBlock(owner, id)
      const interaction = frame.shownTo(owner, id, input.version)
      if ('reason' in interaction) return interaction
      const read = quizOf(interaction)
      if (!read) return refuse('unsupported', '/interactionId')
      const final = finalReason(interaction, now())
      if (final) return final
      runs.flush(interaction.id)
      const raw = objectionSubmission(interaction, read, revealedIn(runs.viewOf(interaction)), input)
      if ('reason' in raw) return raw
      const sent = controller.submit(id, raw.submission)
      return 'reason' in sent ? sent : frame.itemAfter(owner, id)
    }
}

/**
 * Einen abgegebenen Quizversuch teilen (agent-driven-interactions/29; sicherheit.md, Quiz und Berichte): Der Rahmen
 * zeigt zuerst die Vorschau, genau die Nutzlast und die Session, die sie bekäme (`preview`); erst die Bestätigung
 * (`share`) ergibt das Ereignis `quiz_result` über den Controller. Beides nur aus dem Fenster, das das Quiz zeigt, und
 * für die Fassung, die es zeigt.
 *
 * Die Nutzlast baut immer der Hauptprozess aus dem gespeicherten Versuch (`quizResultPayload`); die bestätigte muss
 * genau die sein, die er jetzt baut, und an dieselbe Session gehen, sonst `conflict`. Ein Versuch wird höchstens
 * einmal geteilt: Dieselbe Nutzlast noch einmal, auch nach einem Neustart mit neuer `eventId`, ergibt kein zweites
 * Ereignis, eine andere ist `conflict`. Üben, Abgeben und Bestehen teilen nie etwas (`quiz-runs.ts`).
 */
import type { SessionId } from '../../shared/brands'
import { sameJson } from '../../shared/interactions/canonical-json'
import type { InteractionEventId, InteractionId } from '../../shared/interactions/ids'
import { finalReason, type Interaction } from '../../shared/interactions/interaction'
import { historyOf } from '../../shared/interactions/quiz-run'
import {
  quizResultPayload,
  sharedResultOf,
  type QuizResultPayload,
  type QuizShareChoice
} from '../../shared/interactions/quiz-share'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import type { StoredController } from '../interaction-mcp'
import { createQuizObjections } from './quiz-objections'
import { quizOf, type createQuizRuns } from './quiz-runs'

/** Lauf und Wege eines Quiz aus einer Hand für den Rahmen (`frame.ts`). */
export { createQuizRuns } from './quiz-runs'

/** Die Schritte des Rahmens, die das Teilen braucht (`frame.ts`). */
interface FrameSteps<Owner, Item> {
  claimBlock(owner: Owner, id: InteractionId): void
  shownTo(owner: Owner, id: InteractionId, version: number): Interaction | Refusal
  itemAfter(owner: Owner, id: InteractionId): Item | Refusal
}

type Runs = Pick<ReturnType<typeof createQuizRuns>, 'stateOf' | 'flush'>
type AllRuns = Runs & Pick<ReturnType<typeof createQuizRuns>, 'route' | 'viewOf'>

interface ShareInput {
  version: number
  attemptId: string
  choice: QuizShareChoice
}

interface ConfirmInput extends ShareInput {
  eventId: InteractionEventId
  sessionId: SessionId
  payload: Record<string, unknown>
}

function createQuizShares(controller: Pick<StoredController, 'submit'>, runs: Runs, now: () => number) {
  /** Die Nutzlast zum abgegebenen Versuch aus dem gespeicherten Stand, oder der Grund. */
  function payloadOf(interaction: Interaction, input: ShareInput): QuizResultPayload | Refusal {
    const read = quizOf(interaction)
    if (!read) return refuse('unsupported', '/interactionId')
    const final = finalReason(interaction, now())
    if (final) return final
    runs.flush(interaction.id)
    // Nur ein abgegebener Versuch: Ein laufender hat keine Bewertung und ist noch nicht entschieden.
    const attempt = historyOf(runs.stateOf(interaction.id)).find((each) => each.attemptId === input.attemptId)
    if (!attempt) return refuse('conflict', '/attemptId')
    return quizResultPayload(read.quiz, attempt, input.choice)
  }

  return <Owner, Item>(frame: FrameSteps<Owner, Item>) => {
    /** Die Vorschau: genau die Nutzlast, die `share` senden würde, und die Session, die sie bekäme. Sendet nichts. */
    function preview(
      owner: Owner,
      id: InteractionId,
      input: ShareInput
    ): { payload: QuizResultPayload; sessionId: SessionId } | Refusal {
      frame.claimBlock(owner, id)
      const interaction = frame.shownTo(owner, id, input.version)
      if ('reason' in interaction) return interaction
      const payload = payloadOf(interaction, input)
      return 'reason' in payload ? payload : { payload, sessionId: interaction.owner.sessionId }
    }

    /** Die Bestätigung der gezeigten Vorschau; erst sie ergibt `quiz_result`. */
    function share(owner: Owner, id: InteractionId, input: ConfirmInput): Item | Refusal {
      frame.claimBlock(owner, id)
      const interaction = frame.shownTo(owner, id, input.version)
      if ('reason' in interaction) return interaction
      const payload = payloadOf(interaction, input)
      if ('reason' in payload) return payload
      if (!sameJson(payload, input.payload)) return refuse('conflict', '/payload')
      // Die Session bekäme jetzt eine andere als die gezeigte (Neuzuordnung): erneut bestätigen.
      if (interaction.owner.sessionId !== input.sessionId) return refuse('conflict', '/sessionId')
      const before = sharedResultOf(interaction.events, input.attemptId)
      if (before)
        return sameJson(before.payload, payload) ? frame.itemAfter(owner, id) : refuse('conflict', '/attemptId')
      const sent = controller.submit(id, {
        eventId: input.eventId,
        version: input.version,
        kind: 'quiz_result',
        payload
      })
      return 'reason' in sent ? sent : frame.itemAfter(owner, id)
    }

    return { preview, share }
  }
}

/**
 * Die Wege des Rahmens zu einem Quiz: Aktion im Lauf (`quiz`, Ticket 28), Vorschau und Bestätigung des Teilens
 * (`quizSharePreview`, `quizShare`, Ticket 29) und Widerspruch (`quizObjection`, Ticket 32).
 */
export function quizRoutes(controller: Pick<StoredController, 'submit'>, runs: AllRuns, now: () => number) {
  const shares = createQuizShares(controller, runs, now)
  const objections = createQuizObjections(controller, runs, now)
  return <Owner, Item>(frame: FrameSteps<Owner, Item> & { changed(environmentId: string): void }) => {
    const { preview, share } = shares(frame)
    return { quiz: runs.route(frame), quizSharePreview: preview, quizShare: share, quizObjection: objections(frame) }
  }
}

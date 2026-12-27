/**
 * Der Lauf eines Quiz im App-Rahmen (agent-driven-interactions/28): Er wendet die Aktionen des Nutzers an
 * (`quiz-run.ts`), hält den Stand je Frage und schreibt ihn gedrosselt in die Ansicht des Controllers (Q33), damit
 * ein Versuch einen Wechsel der Frage und einen Neustart übersteht. Nichts davon geht an den Agenten: Ein Quiz ist
 * informativ, es gibt weder Ereignis noch Zustellauftrag; Teilen folgt mit 29.
 *
 * Geübt wird nur an einer veröffentlichten Fassung (`published`); eine abgelaufene oder geschlossene Frage zeigt
 * ihren letzten Stand weiter, nimmt aber keine Aktion mehr an.
 *
 * Ab Ticket 32 gibt der Lauf Uhr, Samen und Pool herein: Ein neuer Versuch bekommt einen zufälligen Samen
 * (`newSeed`), aus dem `drawOrder` Auswahl und Reihenfolge reproduzierbar ableitet; ein Selbsttest mit Zeitgrenze
 * misst gegen `now`. Gesendete Widersprüche stehen in der Ansicht (`objections`).
 */
import * as v from 'valibot'
import { EMPTY_VIEW, type CheckpointView } from '../../shared/interactions/checkpoint'
import type { InteractionId } from '../../shared/interactions/ids'
import { finalReason, type Interaction } from '../../shared/interactions/interaction'
import { randomUUID } from 'node:crypto'
import { quizContentSchema, quizModelOf } from '../../shared/interactions/quick/quiz-content'
import { drawOrder } from '../../shared/interactions/quick/quiz-pool'
import { quizObjectionsOf } from '../../shared/interactions/quiz-objection'
import { applyQuizAction, type QuizAction, type QuizRunState } from '../../shared/interactions/quiz-run'
import { quizRunView, type QuizRunView } from '../../shared/interactions/quiz-run-view'
import { quizSharedOf, type QuizShared } from '../../shared/interactions/quiz-share'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import type { StoredController } from '../interaction-mcp'
import { createViewWrites } from './view-writes'

type Controller = Pick<StoredController, 'viewOf' | 'keepView'>

/** Die Schritte des Rahmens, die eine Aktion im Quiz braucht (`frame.ts`). */
interface FrameSteps<Owner, Item> {
  claimBlock(owner: Owner, id: InteractionId): void
  shownTo(owner: Owner, id: InteractionId, version: number): Interaction | Refusal
  changed(environmentId: string): void
  itemAfter(owner: Owner, id: InteractionId): Item | Refusal
}

/** Inhalt und Modell, wenn die Interaktion ein Quiz ist. */
export function quizOf(interaction: Interaction) {
  if (interaction.content.type !== 'quiz') return undefined
  const read = v.safeParse(quizContentSchema, interaction.content)
  const quiz = read.success ? quizModelOf(read.output) : undefined
  return read.success && quiz ? { content: read.output, quiz } : undefined
}

const runOf = (view: CheckpointView | undefined): QuizRunState => ({
  ...(view?.attempt && { attempt: view.attempt }),
  ...(view?.quiz && { quiz: view.quiz })
})

/** Ein neuer Samen je Versuch; ein Test gibt einen festen herein. */
const randomSeed = (): string => randomUUID()

export function createQuizRuns(controller: Controller, now: () => number, newSeed: () => string = randomSeed) {
  /** Der Stand je Frage, solange er noch nicht geschrieben ist oder seit diesem Lauf gilt. */
  const runs = new Map<InteractionId, QuizRunState>()
  const stateOf = (id: InteractionId): QuizRunState => runs.get(id) ?? runOf(controller.viewOf(id))

  /** Schreibt den Stand zur übrigen Ansicht; scheitert der Speicher, bleibt er für diesen Lauf im Rahmen. */
  function write(id: InteractionId): void {
    const run = runs.get(id)
    if (!run) return
    const { attempt: _attempt, quiz: _quiz, ...rest } = controller.viewOf(id) ?? EMPTY_VIEW
    controller.keepView(id, { ...rest, ...run })
  }
  const writes = createViewWrites(write)

  /** Was der Rahmen vom Lauf zeigt; `undefined`, wenn die Interaktion kein Quiz ist. */
  function viewOf(interaction: Interaction): QuizRunView | undefined {
    const read = quizOf(interaction)
    if (!read) return undefined
    const view = quizRunView(read.content, read.quiz, stateOf(interaction.id), now())
    const objections = quizObjectionsOf(interaction)
    return objections.length ? { ...view, objections } : view
  }

  /** Wendet eine Aktion an der gezeigten Fassung an; danach steht der Stand sofort im Rahmen. */
  function act(interaction: Interaction, action: QuizAction): Refusal | undefined {
    const read = quizOf(interaction)
    if (!read) return refuse('unsupported', '/interactionId')
    const final = finalReason(interaction, now())
    if (final) return final
    if (interaction.state !== 'published') return refuse('closed')
    const hinted = (id: string) => read.content.items.some((item) => item.id === id && item.hint !== undefined)
    const next = applyQuizAction(read.quiz, stateOf(interaction.id), action, hinted, {
      now: now(),
      seed: newSeed(),
      startOrder: (seed) => drawOrder(read.content, read.quiz, seed),
      ...(read.content.timeLimit && { timeLimit: read.content.timeLimit })
    })
    if ('reason' in next) return next
    runs.set(interaction.id, next.run)
    // Eine Abgabe oder ein neuer Versuch geht sofort in den Speicher, Eingaben gedrosselt.
    writes.changed(interaction.id)
    if (action.type !== 'answer') writes.flush(interaction.id)
    return undefined
  }

  /** Der Teil des Rahmeneintrags: `{ quizRun }` bei einem Quiz, dazu die geteilten Versuche (Ticket 29). */
  function partOf(interaction: Interaction): { quizRun?: QuizRunView; quizShared?: QuizShared } {
    const quizRun = viewOf(interaction)
    if (!quizRun) return {}
    const quizShared = quizSharedOf(interaction)
    return quizShared.length ? { quizRun, quizShared } : { quizRun }
  }

  /**
   * Die Aktion aus dem Fenster (Route `interactions.quiz`): wie eine Auswahl nur vom Fenster, das die Frage zeigt, und
   * für die Fassung, die es zeigt. Danach meldet der Rahmen die Änderung und gibt den neuen Eintrag zurück.
   */
  function route<Owner, Item>(frame: FrameSteps<Owner, Item>) {
    return (owner: Owner, id: InteractionId, input: { version: number; action: QuizAction }): Item | Refusal => {
      frame.claimBlock(owner, id)
      const interaction = frame.shownTo(owner, id, input.version)
      if ('reason' in interaction) return interaction
      const refused = act(interaction, input.action)
      if (refused) return refused
      frame.changed(interaction.owner.environmentId)
      return frame.itemAfter(owner, id)
    }
  }

  return { viewOf, partOf, act, route, stateOf, flush: writes.flush, dispose: writes.dispose }
}

/** Ob der Rahmen die Lösung einer Aufgabe schon zeigt: in der Auswertung oder nach „Prüfen“ im Lernmodus. */
export function revealedIn(view: QuizRunView | undefined): (taskId: string) => boolean {
  const feedback = [
    ...(view?.result?.tasks ?? []),
    ...(view?.attempt?.tasks.flatMap((task) => task.feedback ?? []) ?? [])
  ]
  const shown = (each: (typeof feedback)[number]) =>
    each.solution !== undefined || each.explanation !== undefined || each.evidence !== undefined
  return (taskId) => feedback.some((each) => each.taskId === taskId && shown(each))
}

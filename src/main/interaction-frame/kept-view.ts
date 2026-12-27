/**
 * Was der Rahmen zu einer Frage gedrosselt speichert (Ticket 09, 04): die lokale Auswahl, solange die Frage
 * offen auf eine Antwort wartet, und den Checkpoint des Gastes in jedem offenen Zustand, auch bei einer
 * veröffentlichten Seite. Eine beantwortete oder geschlossene Frage bekommt keinen Checkpoint mehr.
 */
import { EMPTY_VIEW, type CheckpointView } from '../../shared/interactions/checkpoint'
import { draftView, type LocalDraft } from '../../shared/interactions/frame'
import { frameQuestionOf } from '../../shared/interactions/frame-question'
import type { GuestCheckpoint } from '../../shared/interactions/guest-checkpoint'
import type { InteractionId } from '../../shared/interactions/ids'
import { isOpen, type Interaction } from '../../shared/interactions/interaction'

type Drafts = { stored(id: InteractionId, questionId: string): LocalDraft | undefined }
type States = { checkpoint(id: InteractionId, version: number): GuestCheckpoint | undefined }

/** Ob der Rahmen den Zustand eines Gastes dieser Frage merkt. */
export const keepsGuestState = (interaction: Interaction): boolean => isOpen(interaction.state)

/**
 * Die Ansicht zum Speichern; `undefined`, wenn es nichts zu merken gibt. Ohne wartende Frage kommt der
 * Checkpoint zur gespeicherten Ansicht (`before`) dazu, statt sie zu ersetzen.
 */
export function keptView(
  interaction: Interaction,
  drafts: Drafts,
  states: States,
  before: CheckpointView | undefined
): CheckpointView | undefined {
  if (!keepsGuestState(interaction)) return undefined
  const guest = states.checkpoint(interaction.id, interaction.version)
  const question = interaction.state === 'pending' ? frameQuestionOf(interaction)?.question : undefined
  if (!question) return guest && { ...(before ?? EMPTY_VIEW), guest }
  const draft = drafts.stored(interaction.id, question.id)
  const current = draft?.version === interaction.version ? draft : undefined
  if (!current && !guest) return undefined
  const view = current ? draftView(question.id, current) : EMPTY_VIEW
  return guest ? { ...view, guest } : view
}

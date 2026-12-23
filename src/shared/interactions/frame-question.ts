/**
 * Was der App-Rahmen zu einer Interaktion zeigt (agent-driven-interactions/04, 11, Q89): die Frage einer
 * Custom-Seite, deren Seite im isolierten Gast läuft, oder die Frage eines Kurztyps, den ein typisierter
 * Baustein im Rahmen selbst rendert (`block`). `question.id` ist in beiden Fällen das Feld, unter dem die
 * Antwort die gewählte Option trägt; Auswahl im Checkpoint, Vorschau und gesendete Antwort lesen es so.
 */
import { answersInFrame, pageOf } from './custom-page'
import { finalReason, type Interaction } from './interaction'
import { refuse, type Refusal } from './reasons'
import { QUICK_TYPE_NAMES, quickTypeOf, type QuickTypeName } from './quick/index'
import type { QuickFrame } from './quick/quick-type'
import { quickFrameOf } from './quick/read'
import { draftFits, leafOf, type ComposeValue, type ComposeValues } from './quick/compose-tree'
import type { GrillingOp } from './quick/grilling-round'

export interface FrameQuestion extends QuickFrame {
  /** Der Baustein im Rahmen; fehlt bei einer Custom-Seite, die im Gast läuft. */
  block?: QuickTypeName
}

/** Der Baustein eines Kurztyps; `undefined` bei einer Custom-Seite oder einem Typ ohne Eintrag. */
const blockOf = (interaction: Interaction): QuickTypeName | undefined =>
  QUICK_TYPE_NAMES.find((name) => name === interaction.content.type)

/** Die Frage im Rahmen; `undefined`, wenn der Rahmen die Interaktion nicht zeigen kann. */
export function frameQuestionOf(interaction: Interaction): FrameQuestion | undefined {
  const page = pageOf(interaction)
  if (page) return { question: page.question }
  const block = blockOf(interaction)
  const quick = block && quickFrameOf(interaction.content, interaction.schema)
  return quick && { ...quick, block }
}

/**
 * Eine Auswahl im Baustein: eine Option (Custom-Form, choice), der Wert eines Blatts im Compose-Baum oder der ganze
 * Entwurf eines Bausteins, der mehrere Felder auf einmal setzt (`values`, Stilauswahl, Ticket 47).
 */
export type FrameSelection =
  | { version: number; optionId: string }
  | { version: number; leafId: string; value: ComposeValue }
  | { version: number; values: ComposeValues }
  /** Ein lokaler Schritt der Fragerunde (Ticket 15): wählen, kommentieren, weiter, überspringen, zeigen. */
  | { version: number; grilling: GrillingOp }
  /** Die Werte, die eine neue Fassung zur erneuten Prüfung markierte, sind geprüft (Ticket 17). */
  | { version: number; reviewed: true }

/**
 * Ob der Rahmen diese Art Auswahl überhaupt setzt: bei einem Kurztyp jede; „Geprüft“ (Ticket 17) auch bei einer
 * Custom-Seite, deren Auswahl sonst nur ihr Gast wählt; `optionId` bei einer Seite mit Antwort im Rahmen (Ticket 20).
 */
const frameMaySet = (shown: FrameQuestion, interaction: Interaction, choice: FrameSelection): boolean =>
  !!shown.block || 'reviewed' in choice || ('optionId' in choice && answersInFrame(interaction))

/**
 * Ob der Rahmen eine Auswahl im Baustein setzen darf (Ticket 11): nur bei einem Kurztyp, für die aktuelle Fassung
 * einer offenen Frage und mit einer angebotenen Option. Sonst der Grund; eine Custom-Seite wählt nur ihr Gast.
 */
export function selectable(
  interaction: Interaction,
  choice: FrameSelection,
  now: number
): FrameQuestion | Refusal<'unauthorized' | 'unsupported' | 'expired' | 'closed' | 'conflict' | 'invalid_input'> {
  const shown = frameQuestionOf(interaction)
  if (!shown) return refuse('unauthorized')
  if (!frameMaySet(shown, interaction, choice)) return refuse('unsupported', '/interactionId')
  const final = finalReason(interaction, now)
  if (final) return final
  if (interaction.version !== choice.version) return refuse('conflict', '/version')
  if (interaction.state !== 'pending') return refuse('closed')
  return choiceFitsShown(shown, interaction, choice)
}

/** Ob die Auswahl selbst zur gezeigten Frage passt: Zweig, Werte, Option oder Wert eines Blatts. */
function choiceFitsShown(
  shown: FrameQuestion,
  interaction: Interaction,
  choice: FrameSelection
): FrameQuestion | Refusal<'invalid_input'> {
  if ('reviewed' in choice) return shown
  if ('grilling' in choice) return shown.grilling ? shown : refuse('invalid_input', '/grilling')
  if ('values' in choice) {
    const fits = quickTypeOf(interaction.content.type)?.fitsValues?.(interaction.content, choice.values)
    return fits ? shown : refuse('invalid_input', '/values')
  }
  if ('optionId' in choice) {
    const offered = !shown.compose && shown.question.options.some((option) => option.id === choice.optionId)
    return offered ? shown : refuse('invalid_input', '/optionId')
  }
  const leaf = shown.compose && leafOf(shown.compose, choice.leafId)
  if (!leaf) return refuse('invalid_input', '/leafId')
  return draftFits(leaf, choice.value) ? shown : refuse('invalid_input', '/value')
}

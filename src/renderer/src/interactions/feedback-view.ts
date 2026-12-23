/**
 * Markierungen, Live-Übertragung und Kommunikationsleiste im App-Rahmen (agent-driven-interactions/18): welche Ziele
 * ein Baustein zum Markieren anbietet, wie ein Ort heißt, wie die Liste gruppiert ist, welche Felder live freigebbar
 * sind, wann die Leiste nicht senden kann und welchen Text die Session bei einem Auftrag erhält.
 */
import type { Annotation, AnnotationAnchor, ReadAnchor } from '../../../shared/interactions/annotations'
import type { FrameItem } from '../../../shared/interactions/frame'
import type { InteractionChatMessages } from '../../../shared/i18n/de/interaction-chat'
import type { InteractionFeedbackMessages } from '../../../shared/i18n/de/interaction-feedback'
import { liveFieldsOf } from '../../../shared/interactions/live-fields'
import { leavesOf } from '../../../shared/interactions/quick/compose-tree'
import type { ChatState } from '../sessions/composer-intent'
import { bindInChat, releasedFields } from './chat-binding'

/** Ein Ziel zum Markieren: ein Abschnitt mit seiner Beschriftung. */
interface MarkTarget {
  id: string
  label: string
}

const labelOf = (node: { id: string; label?: string }): MarkTarget => ({ id: node.id, label: node.label ?? node.id })

/**
 * Die Abschnitte eines Bausteins, die der Rahmen zum Markieren anbietet: Blätter und Schritte eines Compose-Baums,
 * sonst die Optionen der Frage. Eine Custom-Seite hat keine; dort markiert der Nutzer eine Stelle auf ihrem Bild.
 */
export function markTargetsOf(item: FrameItem): MarkTarget[] {
  if (!item.block) return []
  if (item.compose) {
    const steps = item.compose.flatMap((node) => (node.kind === 'steps' ? node.steps.map(labelOf) : []))
    return [...leavesOf(item.compose).map(labelOf), ...steps]
  }
  return item.question.options.map(labelOf)
}

/** Der Ort einer Markierung als Text: Beschriftung des Abschnitts, sonst seine ID. */
export function anchorLabel(
  anchor: ReadAnchor,
  targets: readonly MarkTarget[],
  words: Pick<InteractionFeedbackMessages, 'wholePage' | 'point'>
): string {
  if (anchor.kind === 'page') return words.wholePage
  if (anchor.kind === 'point') return words.point(anchor.x, anchor.y)
  if (anchor.kind === 'row') return anchor.anchor
  return targets.find((target) => target.id === anchor.sectionId)?.label ?? anchor.sectionId
}

/** Die Markierungen einer Frage, die neuesten zuerst: an ihrem Ziel und die verwaisten getrennt. */
export function markerGroups(item: FrameItem): { placed: Annotation[]; orphaned: Annotation[] } {
  const all = [...(item.annotations ?? [])].reverse()
  return { placed: all.filter((one) => !one.orphaned), orphaned: all.filter((one) => one.orphaned) }
}

/** Die Felder, die der Nutzer live freigeben kann, mit Beschriftung. */
export function liveFieldLabels(item: FrameItem, fallback: string): MarkTarget[] {
  const leaves = item.compose ? leavesOf(item.compose).map(labelOf) : []
  return liveFieldsOf(item).map(
    (id) => leaves.find((leaf) => leaf.id === id) ?? { id, label: item.question.text ?? fallback }
  )
}

/** Was die Leiste über die Session weiß: ihre Art und, bei einem offenen Chat, dessen Stand. */
interface BarChannel {
  kind: 'native' | 'terminal' | undefined
  state: ChatState | undefined
}

/**
 * Warum die Leiste gerade nicht senden kann, als Wort; `undefined`, wenn sie kann. Eine Terminal-Session bekommt
 * nichts in ihr Terminal geschrieben, eine native braucht ihren offenen Chat (derselbe Sessionkanal, kein zweiter
 * Schreiber). Gebunden wird an die Fassung, zu der der Text entstand.
 */
export function barRefusal(
  item: FrameItem,
  seen: number,
  channel: BarChannel,
  words: { feedback: InteractionFeedbackMessages; chat: InteractionChatMessages }
): string | undefined {
  if (!channel.kind) return words.feedback.barReason.unknown
  if (channel.kind === 'terminal') return words.feedback.barReason.terminal
  if (!channel.state) return words.feedback.barReason.closed
  const target = { sessionId: item.sessionId, interactionId: item.interactionId, version: seen }
  const bound = bindInChat(item, target, channel.state, 'ask')
  return 'reason' in bound ? words.chat.refusal[bound.reason] : undefined
}

/** Der ausdrückliche Auftrag zur Überarbeitung der gezeigten Fassung, wie ihn die Session erhält. */
export function reviseMessage(words: InteractionFeedbackMessages, item: FrameItem, text: string): string {
  const markers = (item.annotations ?? []).filter((one) => one.version === item.version).length
  return words.reviseText(releasedFields(item), markers, text.trim())
}

/**
 * Die Stelle unter dem Zeiger auf dem eingefrorenen Bild in CSS-Pixeln des sichtbaren Ausschnitts der Seite: das Bild
 * steht verkleinert oder vergrößert in der Fläche, der Anker trägt die Größe des Ausschnitts mit.
 */
export function pointOnImage(
  offset: { x: number; y: number },
  shown: { width: number; height: number },
  viewport: { width: number; height: number }
): Extract<AnnotationAnchor, { kind: 'point' }> | undefined {
  if (shown.width <= 0 || shown.height <= 0 || viewport.width < 1 || viewport.height < 1) return undefined
  const width = Math.round(viewport.width)
  const height = Math.round(viewport.height)
  const scaled = (value: number, size: number, edge: number) =>
    Math.min(edge, Math.max(0, Math.round((value / size) * edge)))
  return {
    kind: 'point',
    x: scaled(offset.x, shown.width, width),
    y: scaled(offset.y, shown.height, height),
    width,
    height
  }
}

/** Wo eine Stelle auf dem gezeigten Bild steht, in Prozent der Fläche (für den Punkt über dem Bild). */
export const pointPercent = (anchor: Extract<AnnotationAnchor, { kind: 'point' }>) => ({
  left: `${(anchor.x / anchor.width) * 100}%`,
  top: `${(anchor.y / anchor.height) * 100}%`
})

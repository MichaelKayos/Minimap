/**
 * Rückfragen von Codex (`item/tool/requestUserInput`, remote-control/21). Eine Anfrage kann mehrere Fragen tragen; sie
 * erscheinen nacheinander, und alle Antworten gehen zusammen zurück. Ob Codex so fragt, bestimmt seine Einstellung;
 * sonst steht die Frage im Text und die Antwort ist die nächste Nachricht.
 */
import * as v from 'valibot'
import type { ProviderAnswer } from '../../../shared/sessions/native-provider'
import { questionCard } from '../../../shared/sessions/native-question'
import { actionId, identifier, nativeRequestId } from '../../../shared/sessions/native-values'
import type { NativeReply } from '../../ports/native-agent-provider'
import type { Message, Rpc } from './rpc'

const question = v.object({
  id: identifier,
  question: v.string(),
  // Eine geheime Antwort stünde im Verlauf: Solche Fragen nimmt Minimap nicht an.
  isSecret: v.nullish(v.literal(false)),
  options: v.nullish(v.array(v.object({ label: v.string(), description: v.nullish(v.string()) })))
})
const asked = v.object({ itemId: actionId, questions: v.pipe(v.array(question), v.nonEmpty(), v.maxLength(10)) })
type Card = NonNullable<ReturnType<typeof cardOf>>
interface Pending {
  id: string | number
  cards: Card[]
  /** Die Frage, die gerade dasteht. */
  at: number
  answers: string[]
  names: string[]
  decision?: 'reply' | 'deny'
}

const METHOD = 'item/tool/requestUserInput'

function cardOf({ question: text, options }: v.InferOutput<typeof question>, action: string, request: string) {
  const choices = (options ?? []).map(({ label, description }) => ({ label, description: description ?? undefined }))
  const card = questionCard(text, choices)
  return card && { ...card, actionId: action, requestId: v.parse(nativeRequestId, request) }
}

export function codexQuestions(rpc: Pick<Rpc, 'send' | 'reject'>, emit: (body: object) => void) {
  const pending = new Map<string, Pending>()
  const cardIn = ({ cards, at }: Pending) => cards[at]

  /** Ob die Anfrage eine Rückfrage war; eine, die Minimap nicht zeigen kann, ist damit abgelehnt. */
  function request({ id, method, params }: Message): boolean {
    if (method !== METHOD || id === undefined) return false
    if (pending.has(String(id))) return true
    const read = v.safeParse(asked, params)
    const cards = read.success
      ? read.output.questions.map((item, index) =>
          cardOf(item, read.output.itemId, index ? `${String(id)}:${index}` : String(id))
        )
      : []
    const shown = cards.filter((card) => card !== undefined)
    if (!read.success || shown.length !== read.output.questions.length) {
      emit({ kind: 'unknown-message', interactive: true })
      rpc.reject(id)
      return true
    }
    pending.set(String(id), {
      id,
      cards: shown,
      at: 0,
      answers: [],
      names: read.output.questions.map((item) => item.id)
    })
    emit({ kind: 'requested', request: shown[0]! })
    return true
  }
  function finish({ actionId: action, requestId }: Card, decision: string): void {
    emit({ kind: 'resolved', actionId: action, requestId, decision })
  }
  function send(item: Pending, decision: 'reply' | 'deny'): NativeReply<true> {
    item.decision = decision
    const answers = Object.fromEntries(item.names.map((name, index) => [name, { answers: [item.answers[index]] }]))
    const result = { answers: decision === 'reply' ? answers : {} }
    return rpc.send({ id: item.id, result }) ? { value: true } : { reason: 'connection-lost' }
  }
  /** `undefined`, wenn die Antwort zu keiner Rückfrage gehört. */
  function answer(input: ProviderAnswer): NativeReply<true> | undefined {
    const item = [...pending.values()].find((one) => cardIn(one)?.requestId === input.requestId)
    const card = item && cardIn(item)
    if (!item || !card) return undefined
    if (item.decision || card.actionId !== input.actionId || card.subject !== input.subject)
      return { reason: 'wrong-request' }
    if (input.decision !== 'reply') return input.decision === 'deny' ? send(item, 'deny') : { reason: 'unsupported' }
    if (!input.text.trim()) return { reason: 'invalid-input' }
    item.answers.push(input.text)
    const next = item.cards[item.at + 1]
    if (!next) return send(item, 'reply')
    item.at++
    finish(card, 'reply')
    emit({ kind: 'requested', request: next })
    return { value: true }
  }
  function resolve(id: unknown): void {
    const item = pending.get(String(id))
    const card = item && cardIn(item)
    if (!card || item.id !== id) return
    pending.delete(String(id))
    finish(card, item.decision ?? 'unknown')
  }
  return { request, answer, resolve, waiting: () => pending.size > 0 }
}

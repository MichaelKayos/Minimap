import { EventType, type StreamChunk } from '@tanstack/ai'
import { useChat, type SubscribeConnectionAdapter } from '@tanstack/ai-vue'
import { computed, shallowReactive, shallowRef } from 'vue'
import type { InferOutput } from 'valibot'
import type { conversation } from '../../../shared/contract/native'
import type { NativeEvent } from '../../../shared/sessions/native-session'

import { createTimeline, type NativeRow } from '../sessions/native-timeline'

type Message = { id: string; role: 'user' | 'assistant'; content: string }
/** Die Tokens des letzten Laufs, ohne Preis (ollama-integration/08, G21). */
export type RunTokens = { inputTokens: number; outputTokens: number }
type Usage = Extract<NativeEvent, { kind: 'usage' }>
const tokensOf = ({ inputTokens, outputTokens }: Usage): RunTokens => ({ inputTokens, outputTokens })

// Nur die Anzeige hört mit. Das Schließen der Verbindung darf keinen Auftrag unterbrechen.
function displayConnection() {
  const queue: StreamChunk[] = []
  let wake: (() => void) | undefined
  const connection: SubscribeConnectionAdapter = {
    async *subscribe(signal) {
      const release = () => wake?.()
      signal?.addEventListener('abort', release)
      try {
        while (!signal?.aborted) {
          const chunk = queue.shift()
          if (chunk) yield chunk
          else
            await new Promise<void>((resolve) => {
              wake = resolve
            })
        }
      } finally {
        signal?.removeEventListener('abort', release)
      }
    },
    async send() {
      /* Aufträge gehen mit ihren Optionen und Bezügen an den Hauptprozess. */
    }
  }
  return {
    connection,
    push(chunk: StreamChunk) {
      queue.push(chunk)
      wake?.()
    }
  }
}

export function useNativeStream(threadId: string) {
  const { connection, push } = displayConnection()
  const chat = useChat({ threadId, connection, live: true, tools: [] })
  const texts = computed(
    () =>
      new Map(
        chat.messages.value.map((message) => [
          message.id,
          message.parts.map((part) => (part.type === 'text' ? part.content : '')).join('')
        ])
      )
  )
  const rows = shallowReactive<NativeRow[]>([])
  const usage = shallowRef<RunTokens>()
  let messageId: string | undefined
  const timeline = createTimeline(rows)
  function append(event: NativeEvent) {
    if (event.kind === 'usage') usage.value = tokensOf(event)
    if (event.kind === 'context-usage' || event.kind === 'usage') return
    if (event.kind === 'text-delta') {
      if (!messageId) {
        messageId = 'a' + event.sequence
        rows.push({ id: messageId, kind: 'assistant' })
        push({ type: EventType.TEXT_MESSAGE_START, messageId, role: 'assistant' })
      }
      push({ type: EventType.TEXT_MESSAGE_CONTENT, messageId, delta: event.text })
      return
    }
    if (messageId) push({ type: EventType.TEXT_MESSAGE_END, messageId })
    messageId = undefined
    if (event.kind === 'started') push({ type: EventType.RUN_STARTED, threadId, runId: event.runId })
    if (event.kind === 'completed') push({ type: EventType.RUN_FINISHED, threadId, runId: event.runId })
    timeline.activity(event)
  }

  function reset(history: InferOutput<typeof conversation>['history']) {
    rows.length = 0
    timeline.reset()
    messageId = undefined
    const last = history.flatMap((turn) => turn.events).findLast((event) => event.kind === 'usage')
    usage.value = last && tokensOf(last)
    const messages: Message[] = []
    for (const turn of history) {
      const id = 'u' + turn.commandId
      timeline.reset()
      const start = turn.events.find((event) => event.kind === 'started')
      rows.push({ id, kind: 'user', references: turn.references ?? [], cwd: start?.config.cwd })
      messages.push({ id, role: 'user', content: turn.prompt })
      for (const event of turn.events) {
        if (event.kind === 'text-delta') {
          const previous = messages.at(-1)
          if (previous && rows.at(-1)?.kind === 'assistant') previous.content += event.text
          else {
            const id = 'a' + event.sequence
            messages.push({ id, role: 'assistant', content: event.text })
            rows.push({ id, kind: 'assistant' })
          }
        } else timeline.activity(event)
      }
    }
    push({ type: EventType.MESSAGES_SNAPSHOT, messages })
  }
  return { rows, texts, usage, reset, append, error: chat.error }
}

/** Was der Chat aus dem Strom zeigt: Verlauf, Texte und die Tokens des letzten Laufs. */
export const shownOf = ({
  rows,
  texts,
  usage
}: Pick<ReturnType<typeof useNativeStream>, 'rows' | 'texts' | 'usage'>) => ({ rows, texts, usage })

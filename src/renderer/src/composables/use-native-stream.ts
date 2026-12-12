import { EventType, type StreamChunk } from '@tanstack/ai'
import { useChat, type SubscribeConnectionAdapter } from '@tanstack/ai-vue'
import { computed, shallowReactive } from 'vue'
import type { InferOutput } from 'valibot'
import type { conversation } from '../../../shared/contract/native'
import type { NativeEvent } from '../../../shared/sessions/native-session'

type Message = { id: string; role: 'user' | 'assistant'; content: string }
type Row = { id: string; kind: 'user' | 'assistant' } | { id: string; kind: 'event'; event: NativeEvent }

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
  const rows = shallowReactive<Row[]>([])
  let messageId: string | undefined
  let cwd: Extract<NativeEvent, { kind: 'started' }>['config']['cwd'] | undefined
  function activity(event: NativeEvent) {
    if (event.kind === 'started') cwd = event.config.cwd
    if (event.kind === 'started' || event.kind === 'resolved') return
    if (event.kind === 'tool' && !event.tool.cwd && cwd) event = { ...event, tool: { ...event.tool, cwd } }
    rows.push({ id: 'e' + event.sequence, kind: 'event', event })
  }
  function append(event: NativeEvent) {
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
    activity(event)
  }

  function reset(history: InferOutput<typeof conversation>['history']) {
    rows.length = 0
    cwd = undefined
    messageId = undefined
    const messages: Message[] = []
    for (const turn of history) {
      const id = 'u' + turn.commandId
      rows.push({ id, kind: 'user' })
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
        } else activity(event)
      }
    }
    push({ type: EventType.MESSAGES_SNAPSHOT, messages })
  }
  return { rows, texts, reset, append, error: chat.error }
}

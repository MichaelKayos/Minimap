/**
 * Die Ereignisse eines Agenten-Turns als Strom, gleich für jeden Anbieter: zuerst `started`, zuletzt genau ein Ende. Was
 * den Turn ausführt (ein Druckaufruf in `turn-stream.ts`, der App Server von Codex), meldet hier nur.
 */
import type { TurnEvent, TurnFailureReason } from '../../shared/agent-provider'

const MAX_TEXT_CHARS = 64 * 1024

export const failure = (reason: TurnFailureReason): Extract<TurnEvent, { kind: 'failure' }> => ({
  kind: 'failure',
  reason
})

export function turnEvents() {
  const waiting: TurnEvent[] = []
  let wake: (() => void) | undefined
  let written = 0

  function emit(event: TurnEvent): void {
    waiting.push(event)
    wake?.()
  }

  return {
    emit,
    /** Laufender Text, zusammen höchstens 64 KiB Zeichen. */
    text(delta: string): void {
      const text = delta.slice(0, MAX_TEXT_CHARS - written)
      written += text.length
      if (text) emit({ kind: 'text-delta', text })
    },
    /** Führt `run` einmal aus; sein Ergebnis ist das Ende. Auch das Ende der Iteration bricht ab. */
    async *stream(run: (signal: AbortSignal) => Promise<TurnEvent>, signal: AbortSignal): AsyncGenerator<TurnEvent> {
      yield { kind: 'started' }
      const stop = new AbortController()
      const finished = run(AbortSignal.any([signal, stop.signal]))
        .catch(() => failure('unclear'))
        .then(emit)
      try {
        for (;;) {
          const event = waiting.shift()
          if (!event) {
            await new Promise<void>((ready) => {
              wake = ready
            })
            wake = undefined
            continue
          }
          yield event
          if (event.kind === 'result' || event.kind === 'failure') break
        }
      } finally {
        stop.abort()
        await finished
      }
    }
  }
}
export type TurnEvents = ReturnType<typeof turnEvents>

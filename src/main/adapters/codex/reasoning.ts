import * as v from 'valibot'

const item = v.object({ type: v.literal('reasoning') })
const delta = v.object({ delta: v.string() })
/** Dieselbe Grenze wie beim Antworttext der Claude-CLI; darüber hinaus fällt die Überlegung weg. */
const LIMIT = 256 * 1024
const CHUNK = 100000

/**
 * Überlegung eines Codex-Laufs (native-agent-sessions/56): Beginn und Ende des Elements als leerer Text, dazwischen
 * die Zusammenfassung. Der Rohtext (`item/reasoning/textDelta`) bleibt beim Anbieter, damit nichts doppelt erscheint.
 * Die Form der Parameter ist wie bei `item/agentMessage/delta` angenommen und nicht durch eine Aufnahme belegt.
 */
export function reasoningStream(emit: (body: object) => void) {
  let used = 0
  let parts = 0
  let written = false
  const send = (text: string) => emit({ kind: 'reasoning', text, observedAt: Date.now() })
  return {
    started(value: unknown) {
      if (!v.is(item, value)) return
      parts = 0
      written = false
      send('')
    },
    completed(value: unknown) {
      if (v.is(item, value)) send('')
    },
    part() {
      parts++
    },
    delta(params: unknown) {
      const read = v.safeParse(delta, params)
      if (!read.success || !read.output.delta) return
      const text = (written && parts > 1 ? '\n\n' : '') + read.output.delta
      parts = Math.min(parts, 1)
      const kept = text.slice(0, Math.max(0, LIMIT - used))
      used += kept.length
      if (kept) written = true
      for (let i = 0; i < kept.length; i += CHUNK) send(kept.slice(i, i + CHUNK))
    }
  }
}

import { watch, type Ref } from 'vue'
import type { Draft } from '../stores/native-chat'
import { latest } from '../util/latest'
import type { NativeDraft } from '../../../shared/contract/native'
import { consume, textMessage } from '../sessions/native-queue'

/**
 * Ein Gesprächsbeitrag neben dem Entwurf (native-agent-sessions/47: Rückfrage, Bitte um Darstellung): nur Text, nur
 * lesend (`textMessage`) und nur bei freier Session; Entwurf, Anhänge und Warteschlange bleiben unberührt. Ergebnis
 * `false`, wenn er nicht hinausging.
 */
export function useNativeText<V>(parts: {
  draft: { options?: NativeDraft['options'] | undefined }
  free: () => boolean
  busy: Ref<boolean>
  sendMessage: (
    message: ReturnType<typeof textMessage>,
    commandId: string
  ) => Promise<{ reason: unknown } | { value: V }>
  feed: { reset(value: V): void; disconnected: Ref<boolean> }
}) {
  return async function sendText(text: string): Promise<boolean> {
    const options = parts.draft.options
    if (!options || !parts.free()) return false
    parts.busy.value = true
    try {
      const result = await parts.sendMessage(textMessage(text, options), crypto.randomUUID())
      if ('reason' in result) return false
      parts.feed.reset(result.value)
      return true
    } catch {
      parts.feed.disconnected.value = true
      return false
    } finally {
      parts.busy.value = false
    }
  }
}

/** Leert nach der Bestätigung nur die Teile der Eingabe, die noch zum gesendeten Auftrag gehören. */
export function useNativeInput(draft: Draft, observing: Ref<boolean>, attached: () => boolean) {
  // Der Verbindungsabbruch entwertet den Klick vor dem Start. Nach dem Start
  // zählt für jeden Teil der Eingabe auch eine Änderung zurück zum alten Wortlaut.
  const nextInput = latest()
  // Der Beobachter erfasst auch Änderungen aus dem Store. Eine erneute Wahl
  // ohne Wertwechsel melden Textfeld und Zitat zusätzlich selbst.
  const edits = { text: 0, quote: 0 }
  function edited(part: keyof typeof edits) {
    edits[part]++
  }
  watch(
    [() => draft.text, () => draft.quote, observing],
    ([text, quote, isObserving], [oldText, oldQuote]) => {
      if (text !== oldText) edited('text')
      if (quote !== oldQuote) edited('quote')
      if (isObserving) nextInput()
    },
    { flush: 'sync' }
  )
  function trackInput(message: Parameters<typeof consume>[1]) {
    const current = nextInput()
    const { text, quote } = edits
    return () => {
      if (!current() || !attached()) return
      consume(draft, message, { text: text === edits.text, quote: quote === edits.quote })
    }
  }
  return { nextInput, edited, trackInput }
}

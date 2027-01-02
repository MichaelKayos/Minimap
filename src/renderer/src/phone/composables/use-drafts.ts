import { computed, reactive, ref, type Ref, type WritableComputedRef } from 'vue'

const GAP = '\n\n'

/** Was nach `sent` dazukam; wer den Entwurf anders fortschrieb, behält ihn ganz. */
function since(draft: string, sent: string): string {
  if (draft === sent) return ''
  return sent && draft.startsWith(sent + GAP) ? draft.slice(sent.length + GAP.length) : draft
}

/** Nicht abgeschickte Texte je Session; `kept`, was ein Neuladen überstand. */
export function useDrafts(kept: readonly (readonly [string, string])[]) {
  const drafts = reactive(new Map<string, string>(kept))
  /** Der Text kam an. Was man inzwischen weiterschrieb, bleibt. */
  function clearDraft(id: string, sent: string): void {
    const rest = since(draftOf(id), sent)
    if (rest) drafts.set(id, rest)
    else drafts.delete(id)
  }
  const draftOf = (id: string): string => drafts.get(id) ?? ''
  return { drafts, draftOf, clearDraft }
}

/**
 * Das Eingabefeld, während eine Nachricht unterwegs ist (remote-control/358): Es zeigt nur, was danach getippt wurde. Im
 * Entwurf steht so lange beides, die Nachricht zuerst. Lehnt der Rechner sie ab oder lädt die Seite neu, geht nichts davon
 * verloren.
 */
export function useSentDraft(
  draft: Ref<string>,
  sending: () => boolean
): { field: WritableComputedRef<string>; leaves: (text: string) => void } {
  const sent = ref('')
  const field = computed({
    get: () => (sending() ? since(draft.value, sent.value) : draft.value),
    set: (value) => (draft.value = sending() ? [sent.value, value].filter(Boolean).join(GAP) : value)
  })
  /** Dieser Text geht jetzt ab. */
  return { field, leaves: (text) => void (sent.value = text) }
}

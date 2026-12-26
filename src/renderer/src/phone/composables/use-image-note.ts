/** Was über die Anhänge einer Nachricht dasteht, und was ein Screenreader davon hört. */
import { computed } from 'vue'
import type { ImageInput } from './use-images'
import { useRemoteText } from './use-remote-text'

/** `waits`: Ein Auftrag läuft, Anhänge gehen erst danach. `refused`: Hier geht nur Text, und jemand wollte etwas anhängen. */
export function useImageNote(images: () => ImageInput | undefined, waits: () => boolean, refused: () => boolean) {
  const t = useRemoteText()
  /** Was die Nachricht aufhält oder schiefging; es steht deutlicher da als ein Stand. */
  const problem = computed(() => {
    const words = t.value.images.problem
    const { problem: found, list, allowed } = images() ?? {}
    if (found) return words[found]
    if (list?.length && allowed === false) return words.model
    return refused() ? words.here : undefined
  })
  const note = computed(() => {
    const { reading, count, full } = images() ?? {}
    if (reading) return undefined
    if (problem.value) return problem.value
    if (waits() && count) return t.value.images.waits
    return full ? t.value.images.full : undefined
  })
  const spoken = computed(() => {
    const { reading, count = 0 } = images() ?? {}
    if (reading) return t.value.images.reading
    return note.value ?? (count ? t.value.images.count(count) : '')
  })
  return { problem, note, spoken }
}

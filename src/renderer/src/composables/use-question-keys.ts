import { onBeforeUnmount, watch, type Ref } from 'vue'
import { questionKey } from '../agent-inbox/question-keys'

/** Was die Tasten an einer Frage auslösen. */
interface QuestionKeyActions {
  count: () => number
  choose: (index: number) => void
  send: () => void
}

/**
 * Hört auf der Nachricht der Frage, nicht im ganzen Fenster: Dorthin setzen j/k, die Liste und „Antworten und weiter“
 * den Fokus, und andere Bereiche behalten ihre Kürzel.
 */
export function useQuestionKeys(card: Readonly<Ref<HTMLElement | null>>, actions: QuestionKeyActions): void {
  let host: HTMLElement | undefined
  function keydown(event: KeyboardEvent) {
    const key = questionKey(event, actions.count())
    if (!key) return
    event.preventDefault()
    if (key.kind === 'choose') actions.choose(key.index)
    else actions.send()
  }
  function leave() {
    host?.removeEventListener('keydown', keydown)
    host = undefined
  }
  watch(
    card,
    (element) => {
      leave()
      host = element?.closest<HTMLElement>('[data-inbox-message]') ?? element ?? undefined
      host?.addEventListener('keydown', keydown)
    },
    { flush: 'post', immediate: true }
  )
  onBeforeUnmount(leave)
}

import { computed, shallowRef } from 'vue'

/**
 * Die Bestätigung des Profils `full` („Ohne Rückfragen“, cli-aufrufe/59): hält die Wahl, die auf „Bestätigen“ wartet,
 * und gibt sie danach genau einmal an `confirmed`. Ob gefragt wird, entscheidet die Stelle mit `ask`; die Anzeige ist
 * `FullConfirmation.vue`. `Choice` ist, was die Stelle zum Weitermachen braucht; ohne eigene Wahl `true`.
 */
export function useFullConfirmation<Choice, Result>(confirmed: (choice: Choice) => Result) {
  const waiting = shallowRef<Choice>()

  /** Lässt `choice` warten und verwirft, was vorher wartete; `undefined`: nichts zu bestätigen. Ob jetzt etwas wartet. */
  function ask(choice: Choice | undefined): boolean {
    waiting.value = choice
    return choice !== undefined
  }

  /** „Bestätigen“: Die Wahl wartet nicht mehr, bevor es mit ihr weitergeht. Ohne wartende Wahl geschieht nichts. */
  function confirm(): Result | undefined {
    const choice = waiting.value
    if (choice === undefined) return undefined
    waiting.value = undefined
    return confirmed(choice)
  }

  /** „Abbrechen“; ob etwas wartete. */
  function cancel(): boolean {
    const waited = waiting.value !== undefined
    waiting.value = undefined
    return waited
  }

  return {
    waiting: computed(() => waiting.value),
    pending: computed(() => waiting.value !== undefined),
    ask,
    confirm,
    cancel
  }
}

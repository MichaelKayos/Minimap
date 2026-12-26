import { reactive } from 'vue'

/** Unter dieser Kennung steht die angefangene Antwort auf eine Frage, neben dem Auftrag an dieselbe Session. */
export const answerKey = (id: string): string => `${id} answer`

/** Nicht abgeschickte Texte je Session; `kept`, was ein Neuladen überstand. */
export function useDrafts(kept: readonly (readonly [string, string])[]) {
  const drafts = reactive(new Map<string, string>(kept))
  /** Der Text kam an. Was man inzwischen weiterschrieb, bleibt. */
  function clearDraft(id: string, sent: string): void {
    if (drafts.get(id) === sent) drafts.delete(id)
  }
  const draftOf = (id: string): string => drafts.get(id) ?? ''
  return { drafts, draftOf, clearDraft }
}

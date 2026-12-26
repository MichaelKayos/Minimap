/** Ein Vorschlag für die Nachricht. Er überschreibt nichts und verschwindet mit dem Weitergehen, solange ihn niemand änderte. */
interface Suggestion {
  drafts: Map<string, string>
  id: string
  text: string
}

export function useSuggestion() {
  let open: Suggestion | undefined
  function suggest(drafts: Map<string, string>, id: string, text: string | undefined): void {
    if (!text || drafts.get(id)?.trim()) return
    drafts.set(id, text)
    open = { drafts, id, text }
  }
  /** Sonst stünde er später als Antwort auf eine Frage da. */
  function withdraw(): void {
    if (open && open.drafts.get(open.id) === open.text) open.drafts.delete(open.id)
    open = undefined
  }
  return { suggest, withdraw }
}

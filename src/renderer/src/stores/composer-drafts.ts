import { defineStore } from 'pinia'
import { reactive } from 'vue'
import { api } from '../app/api'

/** Je Fenster und Projekt. Der leere Schlüssel gehört dem Entwurf vor der ersten Projektwahl. */
export const useComposerDraftsStore = defineStore('composer-drafts', () => {
  const pending = reactive(new Set<string>())
  const drafts = reactive(new Map<string, string>())
  const read = (path: string) => drafts.get(path) ?? ''
  function write(path: string, prompt: string) {
    if (prompt) drafts.set(path, prompt)
    else drafts.delete(path)
  }
  function accept(path: string, prompt: string) {
    if (!path || !prompt.trim() || read(path)) return false
    write(path, prompt)
    return true
  }
  function clear(path: string, prompt: string) {
    if (read(path) === prompt) drafts.delete(path)
  }
  const hasOther = (path?: string) => [...drafts.keys()].some((key) => key !== path)
  async function send(path: string, text: string) {
    const result = await api.environments
      .transferDraft({ path: path || null, text, ...(hasOther(path) && { keepOpen: true as const }) })
      .catch(() => 'unavailable' as const)
    if (result === 'accepted') clear(path, text)
    return result
  }
  async function receive(project: string, apply: (project: string, text: string) => Promise<boolean>) {
    const draft = await api.environments.takeDraft().catch(() => null)
    if (!draft) return
    const accepted = await apply(project, draft.text)
    const confirmed = await api.environments.answerDraft({ requestId: draft.requestId, accepted }).catch(() => false)
    // Bei verspätetem Empfang bleibt das Original in der Startseite. Neue Eingaben bleiben unangetastet.
    if (accepted && !confirmed) clear(project, draft.text)
  }
  return { read, write, accept, clear, pending, hasOther, send, receive }
})

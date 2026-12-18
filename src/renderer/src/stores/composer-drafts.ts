import { defineStore } from 'pinia'
import { reactive } from 'vue'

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
  return { read, write, accept, clear, pending, hasOther }
})

import { reactive } from 'vue'
import { newDraft } from '@render/sessions/native-queue'

// Ausschließlich lokale Beispieldaten. Kein Zugriff auf Electron, laufende Sessions oder Anbieter.
const drafts = new Map()
const files = new Map()
export const queueActions = Symbol('queue')
export const useEnvironmentStore = () => ({ environment: { path: '/Beispielprojekt' } })
export const useGitBranchStore = () => ({ branch: 'studio-demo' })
export const useSessionsStore = () => ({ sessions: [] })
export const useWorktreesStore = () => ({ worktrees: [] })
export const useMarkdownHandoffStore = () => ({ recheck: () => {} })
export const useOpenFile = () => (path) => {
  const d = document.createElement('dialog')
  const pre = document.createElement('pre')
  pre.textContent = files.get(path) ?? 'Beispieldatei · ' + path
  const close = document.createElement('button')
  close.textContent = 'Schließen'
  close.className = 'button'
  close.onclick = () => d.close()
  d.append(pre, close)
  d.onclose = () => d.remove()
  document.body.append(d)
  d.showModal()
}
export function draftFor(id) {
  if (!drafts.has(id))
    drafts.set(
      id,
      reactive({ ...newDraft(), options: { model: 'Sonnet 4.6', profile: 'read-only', effort: 'medium' } })
    )
  return drafts.get(id)
}
export const useNativeChatStore = () => ({
  draftFor,
  async saveAnswer(path, text) {
    if (files.has(path)) return { ok: false, reason: 'changed' }
    files.set(path, text)
    return { ok: true }
  }
})
export const api = {
  providers: { offer: async () => ({ reason: 'unsupported' }) },
  pathOfFile: (file) => file.name,
  clipboard: {
    async writeText(text) {
      await navigator.clipboard.writeText(text)
      return { ok: true }
    }
  },
  host: { id: 'linux' },
  native: {
    inventory: async (id) => ({
      value: { provider: draftFor(id).options.model.startsWith('GPT') ? 'codex' : 'claude', records: [], partial: true }
    }),
    files: async () => ({
      value: [
        'README.md',
        'PRODUCT.md',
        'GLOSSARY.md',
        'docs/architecture.md',
        '.scratch/agents-actors-and-personas/spec.md',
        'src/main/studio/interview-turn.ts',
        ...files.keys()
      ]
    }),
    skills: async () => ({
      value: ['feature-discovery-research', 'ui-clickdummy', 'implement-ticket', 'product-review', 'live-check']
    })
  }
}

/**
 * Der Textweg für eine Terminal-Session ohne verbundenes MCP (M15, Tickets 69 und 59): den
 * Grundkontext als Text in die Zwischenablage, so wie er beim Versand hinausginge (nur Abschnitte,
 * die für Agenten lesbar sind, `preview` in `stores/work-context-sessions.ts`). Kein Auftrag, kein
 * Terminal-Entwurf und keine Verwendungsbuchung: Was der Nutzer einfügt, entscheidet er selbst.
 */
import { ref } from 'vue'
import { api } from '../app/api'
import { useWorkContextSessionsStore } from '../stores/work-context-sessions'

/** `copied`: in der Zwischenablage; `empty`: kein Grundkontext; `failed`: nicht kopiert. */
type CopyState = '' | 'copied' | 'empty' | 'failed'

export function useBaseTextCopy(id: () => string) {
  const sessions = useWorkContextSessionsStore()
  const state = ref<CopyState>('')
  async function copy(): Promise<void> {
    const preview = await sessions.preview(id()).catch(() => null)
    if (!preview) {
      state.value = 'empty'
      return
    }
    const written = await api.clipboard.writeText(preview.text).catch(() => ({ ok: false }))
    state.value = written.ok ? 'copied' : 'failed'
  }
  return { state, copy }
}

import { reactive, ref } from 'vue'
import type { SandboxChangesReply } from '../../../shared/sandbox/changes'
import type { SandboxWorkReply } from '../../../shared/sandbox/removal'
import { api } from '../app/api'
import { sandboxRemoved, type ActionFailure } from '../start/start-page'
import { useSandboxStore } from '../stores/sandbox'

/** Was Minimap in ihr sah; was fehlt, ist noch nicht beantwortet. */
interface Seen {
  changes?: SandboxChangesReply
  work?: SandboxWorkReply
}

/** Was die Rückfrage zeigt (SandboxRemoveDialog.vue). */
interface RemovalQuestion {
  path: string
  name: string
  /** Fehlt bei einer verwaisten: Ihre Karte kennt die Änderungen oder liest sie gerade, und Eigenes läuft dort nicht. */
  seen?: Seen
}

/** „Sandbox löschen …“ (sandbox-projekt/06, 08, 12): fragen, dabei nachsehen, löschen. */
export function useSandboxRemoval() {
  const question = ref<RemovalQuestion>()

  /**
   * Fragt sofort und immer, auch ohne Änderungen; die Antworten füllen die Frage. Arbeitet dort Fremdes, schließt sie
   * sich, und der Hinweis kommt zurück. Nach dem Abbrechen gilt keine Antwort mehr.
   */
  async function ask({ path, name }: { path: string; name: string }): Promise<ActionFailure | undefined> {
    if (question.value) return undefined
    const seen = reactive<Seen>({})
    question.value = { path, name, seen }
    const unknown = { reason: 'unknown' } as const
    const working = api.sandbox.work(path).catch(() => unknown)
    void api.sandbox
      .changes(path)
      .catch(() => unknown)
      .then((changes) => (seen.changes = changes))
    const work = await working
    if (question.value?.seen !== seen) return undefined
    if ('reason' in work && work.reason === 'foreign-writer') {
      question.value = undefined
      return { action: 'removeFailed', reason: work.reason }
    }
    seen.work = work
    return undefined
  }

  /** Fragt nach einer verwaisten, ohne nachzusehen. */
  function askOrphan({ path, name }: { path: string; name: string }): void {
    question.value = { path, name }
  }

  /** Nach der Zustimmung; der Hinweis, wenn sie blieb. */
  async function remove(): Promise<ActionFailure | undefined> {
    const asked = question.value
    question.value = undefined
    return asked && sandboxRemoved(() => useSandboxStore().remove(asked.path))
  }

  return { question, ask, askOrphan, remove, cancel: (): void => void (question.value = undefined) }
}

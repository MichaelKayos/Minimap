/** Warum die Antwort auf eine Rückfrage nicht hinausging (cli-aufrufe/57), je Frage, für die Unterhaltung. */
import type { QuestionFailures } from '../../shared/agent-inbox/question-failures'
import type { AbsolutePath } from '../../shared/brands'
import type { AutopilotQuestionRuns } from '../ports/autopilot-questions'
import type { Disposable } from '../ports/disposable'

type Listener = (failures: QuestionFailures) => void

export function questionFailures(runs: Pick<AutopilotQuestionRuns, 'list'>) {
  const listeners = new Map<AbsolutePath, Set<Listener>>()
  const read = async (root: AbsolutePath): Promise<QuestionFailures> =>
    Object.fromEntries(
      (await runs.list(root)).flatMap(({ questionId, failure }) => (failure ? [[questionId, failure]] : []))
    )
  return {
    /** Die Läufe der Umgebung haben sich geändert: Wer zuhört, bekommt den neuen Stand. */
    async changed(root: AbsolutePath): Promise<void> {
      const current = listeners.get(root)
      if (!current) return
      const failures = await read(root)
      for (const listener of current) listener(failures)
    },
    watch(root: AbsolutePath, listener: Listener): Disposable & { read(): Promise<QuestionFailures> } {
      const current = listeners.get(root) ?? new Set()
      listeners.set(root, current.add(listener))
      return {
        read: () => read(root),
        dispose() {
          current.delete(listener)
          if (!current.size && listeners.get(root) === current) listeners.delete(root)
        }
      }
    }
  }
}

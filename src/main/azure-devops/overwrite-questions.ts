/**
 * Die offenen Rückfragen zu von Hand geänderten Dateien (azure-devops/04), höchstens eine je Fenster. Sie stehen hier
 * und nicht nur in einer Meldung: Ein Fenster, dessen Seite gerade nicht zu sehen ist, liest sie später. Zurück kommt nur
 * die Kennung der Frage mit der Antwort; welche Dateien in welchem Stand gemeint sind, weiß der Abruf selbst.
 */
import { randomUUID } from 'node:crypto'
import type { EditedFile, OverwriteAnswer, OverwriteQuestion } from '../../shared/azure-devops/backlog'

export function createOverwriteQuestions<Window>() {
  const open = new Map<Window, { question: OverwriteQuestion; settle(answer?: OverwriteAnswer): void }>()
  return {
    /** Endet mit der Antwort oder, wenn `signal` abbricht, ohne. */
    ask(window: Window, files: EditedFile[], signal: AbortSignal): Promise<OverwriteAnswer | undefined> {
      if (signal.aborted) return Promise.resolve(undefined)
      return new Promise((resolve) => {
        const settle = (answer?: OverwriteAnswer): void => {
          open.delete(window)
          signal.removeEventListener('abort', end)
          resolve(answer)
        }
        const end = (): void => settle()
        signal.addEventListener('abort', end)
        open.set(window, { question: { id: randomUUID(), files }, settle })
      })
    },
    of: (window: Window): OverwriteQuestion | undefined => open.get(window)?.question,
    /** Zählt nur für die Frage, die dieses Fenster gerade zeigt. */
    answer(window: Window, id: string, answer: OverwriteAnswer): void {
      const asked = open.get(window)
      if (asked?.question.id === id) asked.settle(answer)
    }
  }
}

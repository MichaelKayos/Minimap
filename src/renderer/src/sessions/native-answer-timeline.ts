import * as v from 'valibot'
import { nativeAnswer } from '../../../shared/sessions/native-answer'

const answerRow = v.object({
  ...nativeAnswer.entries,
  id: v.string(),
  kind: v.literal('assistant'),
  cwd: v.optional(v.string())
})
/** Eine Antwort als Zeile der Zeitleiste (native-agent-sessions/57): Text und Zustand stehen in der Zeile selbst. */
export type AnswerRow = v.InferOutput<typeof answerRow>

/**
 * Schreibt Textfragmente in die offene Antwort. Jedes Fragment ersetzt ihre Zeile durch eine mit längerem Text, das
 * Ende setzt sie auf `done`; Zeilen werden nie verändert, damit eine Kopie (die Anzeigepause) ihren Stand behält.
 */
export function createAnswerPlacement<Row>(rows: (Row | AnswerRow)[]) {
  let open: number | undefined
  /** Die offene Antwort; steht an ihrer Stelle keine Antwort mehr, beginnt das nächste Fragment eine neue. */
  function current(): AnswerRow | undefined {
    const row = open === undefined ? undefined : rows[open]
    return v.is(answerRow, row) ? row : undefined
  }
  return {
    /** Hängt Text an die offene Antwort oder beginnt mit `id` eine neue. */
    write(id: string, text: string) {
      const row = current()
      if (row) {
        rows[open!] = { ...row, text: row.text + text }
        return
      }
      open = rows.length
      rows.push({ id, kind: 'assistant', text, state: 'streaming' })
    },
    /** Beendet die offene Antwort; ohne sie geschieht nichts. */
    end() {
      const row = current()
      if (row) rows[open!] = { ...row, state: 'done' }
      open = undefined
    },
    /** Ob die offene Antwort die letzte Zeile ist. */
    last: () => open !== undefined && open === rows.length - 1,
    reset() {
      open = undefined
    }
  }
}

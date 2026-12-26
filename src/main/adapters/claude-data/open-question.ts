/**
 * Die offene Frage im Transkript: ein Aufruf von `AskUserQuestion`, zu dem noch kein Ergebnis steht und nach dem das
 * Gespräch nicht weiterging. Claude Code schreibt den Aufruf, sobald die Frage erscheint, und das Ergebnis erst mit
 * der Antwort (belegt mit 2.1.358). Ob die Session noch wartet, weiß das Transkript nicht: Das sagt ihr Status.
 */
import * as v from 'valibot'
import type { HistoryEntry, OpenQuestion } from '../../../shared/session'
import {
  asTyped,
  continuationLine,
  type Json,
  type messageLine,
  textOf
} from '../../../shared/claude-data/transcript-lines'
import { isRecord } from '../../../shared/util/as-object'
import { maskText } from '../../../shared/util/mask-secrets'
import { oneLine } from '../../../shared/sessions/tool-target'
import { shortened } from '../../../shared/util/cut-text'

const ASK_TOOL = 'AskUserQuestion'

/** Mehr als das ist keine Frage, die jemand liest: Dann gilt die Eingabe als unbekannt. */
const rawText = v.pipe(v.string(), v.maxLength(20_000))
const askInput = v.object({
  questions: v.pipe(
    v.array(
      v.object({
        question: rawText,
        options: v.pipe(v.array(v.object({ label: rawText, description: v.optional(rawText) })), v.maxLength(50))
      })
    ),
    v.maxLength(10)
  )
})

/** Text zur Anzeige: erst maskiert, dann gekürzt. */
const shown = (text: string, limit: number): string => shortened(maskText(text), limit)

/** Die Fragen eines Aufrufs. Die Eingabe schrieb ein Modell: In unbekannter Form gibt es keine. */
function questionsOf(input: unknown): OpenQuestion[] {
  const read = v.safeParse(askInput, input)
  if (!read.success) return []
  return read.output.questions.flatMap(({ question, options }) => {
    const text = question.split('\n').map(oneLine).join('\n').trim()
    if (!text) return []
    return {
      question: shown(text, 2000),
      options: options.map((option) => {
        const description = oneLine(option.description ?? '')
        return {
          label: shown(oneLine(option.label), 200),
          ...(description ? { description: shown(description, 500) } : {})
        }
      })
    }
  })
}

type Line = NonNullable<ReturnType<typeof messageLine>>
type ToolEntry = Extract<HistoryEntry, { kind: 'tool' }>

/** Merkt sich beim Lesen des Verlaufs, Zeile für Zeile, welche Fragen noch offen sind. */
export function openQuestions() {
  const open = new Map<string, { entry: ToolEntry; input: unknown }>()
  /** Die Antwort, die gerade fragt. Claude Code schreibt jeden ihrer Blöcke als eigene Zeile. */
  let asking: unknown

  function onUser(content: unknown): void {
    const blocks = Array.isArray(content) ? content.filter(isRecord) : []
    for (const block of blocks) {
      if (block['type'] === 'tool_result' && typeof block['tool_use_id'] === 'string') open.delete(block['tool_use_id'])
    }
    // Eine neue Nachricht oder die Marke eines Abbruchs. Ergebnisse anderer Werkzeuge und reine Einschübe zählen nicht.
    const other = blocks.some(({ type }) => type !== 'tool_result' && type !== 'text')
    if (other || asTyped(textOf(content)).trim()) open.clear()
  }

  return {
    /** Jede Zeile, bevor ihre Aufrufe dazukommen. `found` fehlt, wenn sie nicht zum Gespräch gehört. */
    line(text: string, found: Line | undefined): void {
      if (!open.size) return
      if (!found) {
        if (continuationLine(text)) open.clear()
      } else if (found.role === 'user') onUser(found.message['content'])
      else if (!found.message['id'] || found.message['id'] !== asking) open.clear()
    },
    /** Ein Aufruf aus einer Antwort mit dem Eintrag, der ihn im Verlauf zeigt. */
    call(message: Json, block: Json, entry: ToolEntry): void {
      if (block['name'] !== ASK_TOOL || typeof block['id'] !== 'string') return
      asking = message['id']
      open.set(block['id'], { entry, input: block['input'] })
    },
    /** Der Verlauf als eigene Liste; Einträge, deren Frage noch offen ist, tragen sie. */
    attach(history: readonly HistoryEntry[]): HistoryEntry[] {
      const asked = new Map<HistoryEntry, HistoryEntry>()
      for (const { entry, input } of open.values()) {
        const questions = questionsOf(input)
        if (questions.length) asked.set(entry, { ...entry, questions })
      }
      return asked.size ? history.map((entry) => asked.get(entry) ?? entry) : [...history]
    }
  }
}

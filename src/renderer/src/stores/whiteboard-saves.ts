/**
 * Laufendes Speichern der Whiteboards (app-whiteboards/05, 06). Lebt vom ersten Einschalten bis zum Ende des Fensters:
 * Auch mit ausgeschaltetem Whiteboard wartet das Schließen, bis geschrieben ist. Je Zeichnung läuft eines nach dem
 * anderen, denn während des Schreibens kann weitergezeichnet werden.
 */
import { defineStore } from 'pinia'
import { watch } from 'vue'
import { rebased, type Board } from '../../../shared/whiteboard/board'
import type { SavedWhiteboard, WhiteboardReason } from '../../../shared/whiteboard/saved'
import { withinLimits } from '../../../shared/whiteboard/schema'
import { api } from '../app/api'
import { m } from '../composables/use-i18n'
import { whiteboardReasonText } from '../whiteboard/file-texts'
import { isUnsaved } from '../whiteboard/page-file'
import { useEditingStore } from './editing'
import { useEnvironmentStore } from './environment'
import { BLANK_PAGE, useWhiteboardStore, type Drawing } from './whiteboard'

interface Attempt {
  /** Speichert, was gerade ungespeichert ist; `true`: Es steht in der Datei. */
  run: () => Promise<boolean>
  result: Promise<boolean>
}

/** Wohin geschrieben wird, wie der Vertrag es annimmt. */
type Target = Parameters<typeof api.whiteboards.save>[0]['target']
type FileTarget = Extract<Target, { kind: 'file' }>

/** Eine Kopie zum Verschicken, ohne die Hüllen der Oberfläche. */
const plain = ({ strokes, notes }: Board) => ({
  strokes: strokes.map((stroke) => ({ ...stroke, points: [...stroke.points] })),
  notes: notes.map((note) => ({ ...note }))
})

/**
 * Die Datei steht mit `sent` da, zusammengeführt vielleicht mit mehr. Was seit dem Absenden dazukam, bleibt auf der
 * Fläche und gilt weiter als ungespeichert.
 */
function settle(now: Drawing, sent: Board, { merged, ...file }: SavedWhiteboard): void {
  if (merged) {
    now.board = rebased(merged.board, { from: sent, to: now.board ?? sent })
    now.saved = { file, ...merged }
    return
  }
  // Karten bleiben beim Speichern in der Datei stehen, in einer neuen gibt es keine.
  const cards = now.saved?.file.path === file.path && !now.saved.missing ? now.saved.cards : undefined
  now.saved = { file, board: sent, ...(cards && { cards }) }
}

export const useWhiteboardSavesStore = defineStore('whiteboardSaves', () => {
  const store = useWhiteboardStore()
  const editing = useEditingStore()
  const environments = useEnvironmentStore()
  const running = new Map<Drawing, Attempt>()

  /** Schreibt die Zeichnung, wie sie jetzt ist. `undefined`: Sie steht in der Datei; sonst merkt sie sich den Grund. */
  async function write(drawing: Drawing, target: Target): Promise<WhiteboardReason | undefined> {
    const { board } = drawing
    if (!board) return undefined
    const stillHere = environments.staysHere()
    const file = withinLimits(board)
      ? await api.whiteboards.save({ board: plain(board), target }).catch(() => ({ reason: 'failed' as const }))
      : { reason: 'too-large' as const }
    if (!stillHere()) return 'failed'
    const now = store.today(drawing)
    now.problem = 'reason' in file ? file.reason : undefined
    if ('reason' in file) return file.reason
    now.loadProblem = undefined
    settle(now, board, file)
    store.written = file
    return undefined
  }

  /** Ebenso in eine außen geänderte Datei: mit dem zuletzt gelesenen oder geschriebenen Stand als Grundlage. */
  function merge(drawing: Drawing, target: FileTarget): Promise<WhiteboardReason | undefined> {
    const base = store.today(drawing).saved?.board
    return write(drawing, base ? { ...target, base: plain(base) } : target)
  }

  /** Läuft für diese Zeichnung schon eines, folgt `run` darauf und schreibt, was seitdem dazukam. */
  function save(drawing: Drawing, run: Attempt['run']): Promise<boolean> {
    const before = running.get(drawing)
    const result = (before ? before.result.then((saved) => saved && run()) : run()).finally(() => {
      if (running.get(drawing) === attempt) running.delete(drawing)
    })
    const attempt: Attempt = { run, result }
    running.set(drawing, attempt)
    return result
  }

  const settled = (drawing: Drawing): Promise<boolean> => running.get(drawing)?.result ?? Promise.resolve(true)

  function ask(problem?: WhiteboardReason): Promise<string> {
    const { save: yes, discard, cancel } = m().files.editing
    return editing.ask({
      message: m().whiteboard.question,
      ...(problem && { detail: whiteboardReasonText(problem, m()) }),
      choices: [
        { id: 'save', label: yes },
        { id: 'discard', label: discard },
        { id: 'cancel', label: cancel }
      ],
      cancelId: 'cancel'
    })
  }

  /**
   * Wartet auf laufendes Speichern und fragt, solange danach etwas ungespeichert ist. `true`: Es steht in der Datei, oder
   * der Nutzer verwirft es.
   */
  async function confirm(drawing: Drawing, run: Attempt['run']): Promise<boolean> {
    await settled(drawing)
    for (let now = store.today(drawing); isUnsaved(now); now = store.today(drawing)) {
      const choice = await ask(now.problem ?? now.loadProblem)
      if (choice !== 'save') return choice === 'discard'
      if (!(await save(drawing, run))) return false
    }
    return true
  }

  /** Scheitert, was beim Schließen des Fensters noch läuft, entscheidet der Nutzer. */
  async function finishRunning(): Promise<boolean> {
    for (let next = [...running][0]; next; next = [...running][0]) {
      const [drawing, { run, result }] = next
      if (!(await result) && !(await confirm(drawing, run))) return false
    }
    return true
  }

  /** Die Frage zur leeren Fläche, solange das Whiteboard an ist. */
  let blankQuestion: (() => Promise<boolean>) | undefined
  function askBeforeLeaving(question: () => Promise<boolean>): () => void {
    blankQuestion = question
    return () => {
      if (blankQuestion === question) blankQuestion = undefined
    }
  }

  // Beim Schließen des Fensters. Wer nach der Zustimmung weiterzeichnet, widerruft sie.
  let revoke: (() => void) | undefined
  editing.addLeaveCheck(async (invalidate, acknowledge) => {
    revoke = undefined
    acknowledge()
    if (blankQuestion && !(await blankQuestion())) return false
    if (!(await finishRunning())) return false
    revoke = invalidate
    return true
  })
  watch(
    () => store.boardOf(BLANK_PAGE),
    () => {
      revoke?.()
      revoke = undefined
    },
    { flush: 'sync' }
  )

  return { write, merge, save, confirm, askBeforeLeaving }
})

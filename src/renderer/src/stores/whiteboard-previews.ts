/**
 * Die Vorschauen der Whiteboard-Kacheln (whiteboards/03): je Board einmal gelesen über
 * `whiteboard-library.read`, das nichts schreibt und keinen Wächter anlegt. Eine Kachel fragt erst,
 * wenn sie ins Bild kommt; höchstens `PARALLEL` Dateien werden zugleich gelesen. Was nicht zu
 * lesen ist, auch eine gescheiterte Anfrage, wird der Fehler dieser einen Kachel.
 * `refresh` liest ein Board neu, etwa nach dem Editor; `clear` vergisst alles, und Antworten
 * von davor zählen nicht mehr.
 */
import { defineStore } from 'pinia'
import { shallowReactive } from 'vue'
import type { CanvasState } from '../../../shared/canvas/model'
import type { WhiteboardScope } from '../../../shared/contract/whiteboard-library'
import { api } from '../app/api'
import { boardPreview, type BoardPreview } from '../whiteboards/board-preview'

/** So viele Boards liest die Übersicht zugleich. */
const PARALLEL = 4

interface Wanted {
  scope: WhiteboardScope
  path: string
}

const keyOf = ({ scope, path }: Wanted): string => `${scope}:${path}`

const unreadable: CanvasState = { kind: 'unavailable', reason: 'unreadable' }

export const useWhiteboardPreviewsStore = defineStore('whiteboard-previews', () => {
  const previews = shallowReactive(new Map<string, BoardPreview>())
  const waiting: Wanted[] = []
  const asked = new Set<string>()
  /** Während des Lesens neu angefragt: Nach der Antwort liest die Übersicht noch einmal. */
  const again = new Set<string>()
  let running = 0
  let generation = 0

  async function read(board: Wanted, run: number): Promise<void> {
    let preview: BoardPreview
    try {
      preview = boardPreview(await api.whiteboardLibrary.read({ scope: board.scope, path: board.path }))
    } catch {
      preview = boardPreview(unreadable)
    }
    if (run !== generation) return
    const key = keyOf(board)
    asked.delete(key)
    previews.set(key, preview)
    if (again.delete(key)) enqueue(board)
  }

  function pump(): void {
    while (running < PARALLEL && waiting.length > 0) {
      const next = waiting.shift()
      if (!next) break
      running++
      const run = generation
      void read(next, run).finally(() => {
        if (run === generation) running--
        pump()
      })
    }
  }

  function enqueue(board: Wanted): void {
    asked.add(keyOf(board))
    waiting.push(board)
    pump()
  }

  /** Die Vorschau des Boards, sobald gelesen; `undefined`, solange sie lädt. */
  function previewOf(board: Wanted): BoardPreview | undefined {
    return previews.get(keyOf(board))
  }

  /** Liest die Vorschau, wenn sie noch fehlt und nicht schon angefragt ist. */
  function request(board: Wanted): void {
    const key = keyOf(board)
    if (previews.has(key) || asked.has(key)) return
    enqueue(board)
  }

  /** Liest das Board neu; bis die Antwort da ist, bleibt die alte Vorschau stehen. */
  function refresh(board: Wanted): void {
    if (asked.has(keyOf(board))) again.add(keyOf(board))
    else enqueue(board)
  }

  function clear(): void {
    generation++
    running = 0
    waiting.length = 0
    asked.clear()
    again.clear()
    previews.clear()
  }

  return { previewOf, request, refresh, clear }
})

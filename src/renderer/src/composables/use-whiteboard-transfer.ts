/**
 * Ein Board in den anderen Speicherbereich kopieren oder verschieben (whiteboards/07, Spec
 * Entscheidungen 7, 8, 15 und 16; Clickdummy „Nach … kopieren“, „Nach … verschieben“).
 *
 * Vor dem Dialog: Ein offener Entwurf des Boards wird geschrieben (sonst sperrt der Dialog, ebenso
 * bei Ungespeichertem aus dem schnellen Zeichnen, `use-whiteboard-settled.ts`), die
 * Bibliothek des Ziels gelesen (Namen und Gruppen) und die Vorschau geholt, die zeigt, welche
 * Bezüge im Ziel neutral werden. Abbruch schreibt nichts und lässt die Übersicht, wie sie ist.
 * Hat sich die Quelle seit der Vorschau geändert, lädt die Vorschau neu und der Dialog bleibt.
 * Nach der Übertragung zeigt die Übersicht das Ziel: Bereich, Gruppe und das geöffnete Board.
 *
 * Wer den Dialog zeigt, ruft `useWhiteboardTransfer` selbst auf und bekommt eigenen Zustand.
 */
import { computed, ref, shallowRef } from 'vue'
import type {
  ReplacedReference,
  WhiteboardLibrary,
  WhiteboardScope,
  WhiteboardTransferReason,
  WhiteboardTransferResult
} from '../../../shared/contract/whiteboard-library'
import { fileReasonText, type FileReason } from '../../../shared/file-problem'
import { groupTree, parentChoices } from '../../../shared/whiteboards/group-tree'
import { otherScope } from '../../../shared/whiteboards/transfer'
import { api } from '../app/api'
import { useNoticesStore } from '../stores/notices'
import { useWhiteboardLibraryStore } from '../stores/whiteboard-library'
import { useWhiteboardOverviewStore } from '../stores/whiteboard-overview'
import { useWhiteboardScopeStore } from '../stores/whiteboard-scope'
import { useWhiteboardWrites } from '../stores/whiteboard-writes'
import { useMessages } from './use-i18n'
import { useWhiteboardSettled } from './use-whiteboard-settled'

/** Das Board, das übertragen wird. */
interface TransferBoard {
  id: string
  path: string
  name: string
}

/** Was offen ist: welches Board, von wo, wohin, und ob es danach am Ursprung geht. */
export interface TransferRequest {
  board: TransferBoard
  from: WhiteboardScope
  to: WhiteboardScope
  move: boolean
}

/** Die Vorschau: das Board im Ziel als Text, der gelesene Stand der Quelle und was ersetzt wird. */
export interface TransferPreview {
  text: string
  hash: string
  replaced: ReplacedReference[]
}

export function useWhiteboardTransfer() {
  const t = useMessages()
  const scope = useWhiteboardScopeStore()
  const writes = useWhiteboardWrites()
  const library = useWhiteboardLibraryStore()
  const overview = useWhiteboardOverviewStore()
  const settled = useWhiteboardSettled()
  const notices = useNoticesStore()

  const request = shallowRef<TransferRequest>()
  /** Die Bibliothek des Ziels, nur für diesen Dialog; die Übersicht behält ihre. */
  const target = shallowRef<WhiteboardLibrary>()
  const preview = shallowRef<TransferPreview>()
  const checking = ref(false)
  const busy = ref(false)
  const error = ref('')

  const targetPaths = computed(() => target.value?.boards.map((board) => board.path) ?? [])
  const targetFolder = computed(() => target.value?.folder)
  const choices = computed(() => {
    const groups = target.value?.groups ?? []
    return parentChoices(groupTree(groups), groups, undefined)
  })

  function reasonText(reason: WhiteboardTransferReason): string {
    const words = t.value.whiteboardTransfer.problem
    if (reason === 'gone' || reason === 'exists' || reason === 'changed') return words[reason]
    return fileReasonText(reason, t.value.failures.file)
  }

  async function loadTarget(to: WhiteboardScope): Promise<void> {
    try {
      target.value = await api.whiteboardLibrary.library({ scope: to })
    } catch {
      target.value = undefined
    }
  }

  async function loadPreview(open: TransferRequest): Promise<void> {
    let result: Awaited<ReturnType<typeof api.whiteboardLibrary.transferPreview>>
    try {
      result = await api.whiteboardLibrary.transferPreview({ from: open.from, path: open.board.path, to: open.to })
    } catch {
      result = { reason: 'failed' }
    }
    if (request.value !== open) return
    if ('ok' in result) preview.value = { text: result.text, hash: result.hash, replaced: result.replaced }
    else error.value = reasonText(result.reason)
  }

  /** Prüft Entwurf, Ziel und Bezüge; ohne gültige Vorschau bleibt Bestätigen gesperrt. */
  async function check(open: TransferRequest): Promise<void> {
    checking.value = true
    const written = await settled({ scope: open.from, path: open.board.path })
    if (request.value !== open) return
    if (!written) {
      error.value = t.value.whiteboardTransfer.problem.unsaved
      checking.value = false
      return
    }
    await Promise.all([loadTarget(open.to), loadPreview(open)])
    if (request.value === open) checking.value = false
  }

  function ask(board: TransferBoard, move: boolean): void {
    if (busy.value) return
    const from = scope.scope
    const open: TransferRequest = {
      board: { id: board.id, path: board.path, name: board.name },
      from,
      to: otherScope(from),
      move
    }
    request.value = open
    target.value = undefined
    preview.value = undefined
    error.value = ''
    void check(open)
  }

  /** Die Gruppe und ihre Vorfahren im Ziel, damit der Zweig nach dem Wechsel offen ist. */
  function lineOf(group: string | undefined): string[] {
    const tree = groupTree(target.value?.groups ?? [])
    const line: string[] = []
    for (let at = group; at !== undefined && !line.includes(at); at = tree.parentOf(at)) line.push(at)
    return line
  }

  /** Zeigt das Ziel: Bereich, Gruppe oder „Alle“, ohne Suche, das Board geöffnet. */
  async function showTarget(open: TransferRequest, done: Extract<WhiteboardTransferResult, { ok: true }>) {
    const group = done.board.group
    overview.reveal(lineOf(group))
    scope.choose(open.to)
    await library.load(open.to)
    overview.search('')
    overview.show(group ?? 'all')
    overview.remember(done.board.id)
    library.open({ scope: open.to, path: done.board.path, name: done.board.name })
    if (done.source === 'remove-failed') {
      const scopes = t.value.whiteboards.scope
      notices.showNotice(t.value.whiteboardTransfer.removeFailed(open.board.name, scopes[open.from]))
    }
  }

  async function failed(open: TransferRequest, reason: WhiteboardTransferReason): Promise<void> {
    error.value = reasonText(reason)
    if (reason === 'changed') {
      preview.value = undefined
      await check(open)
    } else if (reason === 'gone' || reason === 'exists') {
      await loadTarget(open.to)
    }
  }

  /** Überträgt mit dem Namen und der Gruppe des Ziels; ein Grund bleibt im Dialog stehen. */
  async function submit(name: string, group: string | undefined): Promise<void> {
    const open = request.value
    const seen = preview.value
    if (!open || !seen || busy.value || checking.value) return
    busy.value = true
    error.value = ''
    if (!(await settled({ scope: open.from, path: open.board.path }))) {
      busy.value = false
      error.value = t.value.whiteboardTransfer.problem.unsaved
      return
    }
    let result: WhiteboardTransferResult
    try {
      result = await writes.transfer({
        from: open.from,
        path: open.board.path,
        to: open.to,
        name,
        id: open.board.id,
        hash: seen.hash,
        move: open.move,
        ...(group !== undefined ? { group } : {})
      })
    } catch {
      result = { reason: 'failed' satisfies FileReason }
    }
    busy.value = false
    if (!('ok' in result)) return failed(open, result.reason)
    request.value = undefined
    await showTarget(open, result)
  }

  function cancel(): void {
    if (busy.value) return
    request.value = undefined
    target.value = undefined
    preview.value = undefined
    error.value = ''
    checking.value = false
  }

  return {
    request,
    preview,
    choices,
    targetPaths,
    targetFolder,
    checking,
    busy,
    error,
    askCopy: (board: TransferBoard) => ask(board, false),
    askMove: (board: TransferBoard) => ask(board, true),
    submit,
    cancel
  }
}

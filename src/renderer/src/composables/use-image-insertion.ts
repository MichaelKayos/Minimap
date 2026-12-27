import { onDeactivated, onScopeDispose, ref, shallowRef } from 'vue'
import type { EditorView } from '@codemirror/view'
import { markdownAddress } from '../preview/document-link'
import { isolateHistory } from '@codemirror/commands'

interface Pending {
  id: number
  file: File
  path: string
  current: () => boolean
  insert: (link: string) => void
}

function markdownLink(path: string, name: string) {
  const label = name.replace(/[\\[\]*_~`]/g, '\\$&')
  const target = markdownAddress(path)
  return '![' + label + '](' + target + ')'
}

export function useImageInsertion(source: () => string | undefined, editor: () => EditorView | undefined) {
  const pending = shallowRef<Pending>()
  const folder = ref('')
  let serial = 0
  let queue: File[] = []
  function close() {
    queue = []
    pending.value = undefined
  }
  onScopeDispose(close)
  onDeactivated(close)

  function ask(view: EditorView, path: string, from: number, to: number) {
    const file = queue.shift()
    if (!file) {
      close()
      return
    }
    const doc = view.state.doc
    folder.value ||= 'assets/' + path.slice(path.lastIndexOf('/') + 1).replace(/\.(md|markdown)$/i, '')
    pending.value = {
      id: ++serial,
      file,
      path,
      current: () =>
        pending.value?.file === file &&
        source() === path &&
        editor() === view &&
        view.state.doc === doc &&
        !view.state.readOnly,
      insert: (link: string) => {
        const end = from + link.length
        view.dispatch({
          changes: { from, to, insert: link },
          selection: { anchor: end },
          annotations: isolateHistory.of('full'),
          userEvent: 'input.image',
          scrollIntoView: true
        })
        ask(view, path, end, end)
      }
    }
  }

  function dragOver(event: DragEvent) {
    const data = event.dataTransfer
    if (
      !source() ||
      !data ||
      !Array.from(data.items).some((item) => item.kind === 'file' && item.type.startsWith('image/'))
    )
      return
    event.preventDefault()
    data.dropEffect = 'copy'
  }

  function receive(event: ClipboardEvent | DragEvent) {
    const sourceFiles = 'clipboardData' in event ? event.clipboardData?.files : event.dataTransfer?.files
    const path = source()
    const view = editor()
    if (!path || !view || view.state.readOnly || !sourceFiles?.length) return
    const files = Array.from(sourceFiles).filter((file) => file.type.startsWith('image/'))
    if (!files.length) return
    event.preventDefault()
    event.stopPropagation()
    if (pending.value) return
    queue = files
    const selection = view.state.selection.main
    const pos = 'clientX' in event ? view.posAtCoords({ x: event.clientX, y: event.clientY }) : null
    ask(view, path, pos ?? selection.from, pos ?? selection.to)
  }

  function insert(path: string, name: string, chosen: string) {
    folder.value = chosen
    pending.value?.insert(markdownLink(path, name))
  }
  return { pending, folder, dragOver, receive, insert, close }
}

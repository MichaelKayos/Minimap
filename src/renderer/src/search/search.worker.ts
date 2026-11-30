/**
 * Die Suche nach Dateinamen in einem eigenen Thread: Bei hunderttausenden
 * Dateien stünden sonst die Oberfläche und die Terminals.
 */
import { FileIndex } from './file-index'
import type { SearchRequest, SearchState } from './search-messages'

const index = new FileIndex()
let input = ''
/** Noch nicht gesucht. */
let nextInput: string | undefined
let done = false
let truncated = false
let unreadable = 0
let scheduled = false

function report(): void {
  scheduled = false
  if (nextInput !== undefined) {
    input = nextInput
    nextInput = undefined
    index.setQuery(input)
  }
  const state: SearchState = { input, done, truncated, unreadable, ...index.result() }
  postMessage(state)
}

addEventListener('message', ({ data }: MessageEvent<SearchRequest>) => {
  if (data.kind === 'query') nextInput = data.input
  else {
    index.add(data.files)
    done = data.done
    truncated = data.truncated
    unreadable = data.unreadable
  }
  // Erst nach den wartenden Nachrichten: Wer schnell tippt, sucht so nur einmal.
  if (!scheduled) setTimeout(report)
  scheduled = true
})

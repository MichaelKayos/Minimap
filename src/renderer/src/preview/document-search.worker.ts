import { findOffsets, type SearchOptions } from './document-matches'

addEventListener('message', ({ data }: MessageEvent<{ text: string; options: SearchOptions }>) => {
  postMessage(findOffsets(data.text, data.options))
})
postMessage('ready')

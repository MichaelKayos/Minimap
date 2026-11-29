import { highlightCode } from './highlight'
import { renderMarkdown } from './markdown'
import type { RenderJob, RenderResult } from './render-job'

addEventListener('message', async ({ data: job }: MessageEvent<RenderJob>) => {
  let result: RenderResult = {}
  try {
    result = {
      html:
        job.kind === 'markdown'
          ? await renderMarkdown(job.text)
          : await highlightCode(job.text, job.language)
    }
  } catch (error) {
    console.error('Vorschau darstellen:', error)
  }
  postMessage(result)
})

import type { RenderJob } from './render-job'
import { runJob } from './run-job'

addEventListener('message', async ({ data: job }: MessageEvent<RenderJob>) => {
  postMessage(await runJob(job))
})

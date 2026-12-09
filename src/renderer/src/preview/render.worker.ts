import type { RenderJob } from './render-job'
import { runJob } from './run-job'

addEventListener('message', ({ data: job }: MessageEvent<RenderJob>) => {
  void runJob(job).then((result) => postMessage(result))
})

import type { RenderRequest, RenderReply } from './render-job'
import { runJob } from './run-job'

addEventListener('message', ({ data: { id, job } }: MessageEvent<RenderRequest>) => {
  void runJob(job).then((result) => postMessage({ id, result } satisfies RenderReply))
})

import type { RenderJob } from './render-job'

/** Text sofort anzeigen. Nur Diagramme warten nach einer Eingabe auf eine kurze Pause. */
export function createDraftRenderer(render: (job: RenderJob) => void) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let previous: string | undefined
  function submit(job: RenderJob | undefined) {
    clearTimeout(timer)
    if (!job) return
    if (job.kind !== 'markdown' || job.profile !== 'file') return render(job)
    const typing = previous !== undefined && previous !== job.text
    previous = job.text
    if (!typing || !/(?:`{3,}|~{3,})[ \t]*mermaid\b/i.test(job.text)) return render(job)
    render({ ...job, deferDiagrams: true })
    timer = setTimeout(() => render(job), 280)
  }
  return { submit, dispose: () => clearTimeout(timer) }
}

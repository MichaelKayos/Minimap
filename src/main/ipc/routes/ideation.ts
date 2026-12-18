import { randomUUID } from 'node:crypto'
import type { AbsolutePath } from '../../../shared/brands'
import { ideation, type IdeaFailure, type IdeaRequest } from '../../../shared/contract/ideation'
import { messages } from '../../../shared/i18n/current'
import { WindowPart, type ScopeOf } from '../../page/connection-scope'
import type { AgentProvider } from '../../ports/agent-provider'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { DialogHost } from '../../ports/host-dialog'
import type { Connection } from '../../ports/connection'
import type { WindowRegistry } from '../../ports/window-registry'
import { generateIdea, ideaHistory, previousIdea, researchIdea, saveIdea } from '../../studio'
import type { Terminals } from '../../terminal'
import type { AppRouter } from '../sender'
import { environmentPathIn } from './window'

interface Parts {
  provider: AgentProvider | undefined
  lease: Terminals['withBackgroundLease']
  registry: Pick<WindowRegistry, 'environmentOf'>
  scopeOf: ScopeOf
  files: EnvironmentFiles
  dialog: Pick<DialogHost, 'message'>
}

type Task = 'generate' | 'research'
interface Grant {
  request: IdeaRequest
  root: AbsolutePath
  stop: AbortController
  pending: Set<Task>
  running: Set<Task>
  expires: number
}
const cancelled = { reason: 'cancelled' } as const

/** Freigabe und Abbruch gehören zur Seite. Jede Teilaufgabe darf genau einmal starten. */
function createGrants() {
  const jobs = new Map<string, Grant>()
  function cancel(id: string) {
    jobs.get(id)?.stop.abort()
    jobs.delete(id)
  }
  function approve(request: IdeaRequest, root: AbsolutePath) {
    for (const [id, grant] of jobs) if (!grant.running.size && grant.expires < Date.now()) cancel(id)
    if (jobs.size >= 8) return { reason: 'busy' } as const
    const id = randomUUID()
    const pending = new Set<Task>(['generate'])
    if (request.research) pending.add('research')
    jobs.set(id, {
      request,
      root,
      pending,
      stop: new AbortController(),
      running: new Set(),
      expires: Date.now() + 60000
    })
    return { id }
  }
  async function run<T>(
    id: string,
    task: Task,
    current: (root: AbsolutePath) => boolean,
    work: (job: Grant) => Promise<T>
  ): Promise<T | IdeaFailure> {
    const job = jobs.get(id)
    if (!job || !current(job.root) || job.expires < Date.now() || !job.pending.delete(task)) return cancelled
    job.running.add(task)
    try {
      const result = await work(job)
      return current(job.root) && !job.stop.signal.aborted ? result : cancelled
    } finally {
      job.running.delete(task)
      if (!job.pending.size && !job.running.size) jobs.delete(id)
    }
  }
  return {
    approve,
    run,
    cancel,
    dispose() {
      for (const id of jobs.keys()) cancel(id)
    }
  }
}

export function routeIdeation(router: AppRouter, parts: Parts) {
  const { files, scopeOf, registry } = parts
  const path = environmentPathIn(registry)
  const windows = new WindowPart<ReturnType<typeof createGrants>>()
  function context(page: Connection) {
    const scope = scopeOf(page)
    const current = (root: AbsolutePath) => scope.alive && registry.environmentOf(page)?.path === root
    return { grants: windows.of(scope, createGrants), current }
  }
  return router.area(ideation, {
    async start(request, page) {
      if (Boolean(request.parent) !== Boolean(request.feedback)) return { reason: 'invalid' }
      if (!parts.provider?.turns) return { reason: 'unavailable' }
      const root = path(page)
      const { grants, current } = context(page)
      const labels = messages().studio.ideaConsent
      const decision = await parts.dialog.message(page, {
        kind: 'question',
        message: request.research ? labels.both : labels.generate,
        detail: [labels.detail, root, request.idea, request.feedback].filter(Boolean).join('\n\n'),
        buttons: [labels.cancel, labels.allow],
        defaultId: 0,
        cancelId: 0
      })
      if (decision !== 1 || !current(root)) return { reason: 'denied' }
      return grants.approve(request, root)
    },
    generate({ id }, page) {
      const { grants, current } = context(page)
      return grants.run(id, 'generate', current, async ({ root, request, stop }) => {
        const valid = () => current(root) && !stop.signal.aborted
        const previous = await previousIdea(files, root, request)
        if ('reason' in previous) return previous
        if (!valid()) return cancelled
        const output = await generateIdea(parts, root, request, previous.html, stop.signal)
        if ('reason' in output) return output
        return saveIdea(files, root, randomUUID(), request, output.html, valid)
      })
    },
    research({ id }, page) {
      const { grants, current } = context(page)
      return grants.run(id, 'research', current, ({ root, request, stop }) =>
        researchIdea(parts, root, request, stop.signal)
      )
    },
    cancel({ id }, page) {
      context(page).grants.cancel(id)
    },
    history(_, page) {
      return ideaHistory(files, path(page))
    }
  })
}

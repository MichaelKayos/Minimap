import { randomUUID } from 'node:crypto'
import type { PromptTextOf } from '../../../../shared/prompts/text-of'
import type { AbsolutePath } from '../../../../shared/brands'
import { ideation, type IdeaFailure, type IdeaRequest } from '../../../../shared/contract/ideation'
import { messages } from '../../../../shared/i18n/current'
import { WindowPart, type ScopeOf } from '../../../page/connection-scope'
import { oncePermit, type OncePermit } from '../../../page/once-permit'
import type { AgentProvider } from '../../../ports/agent-provider'
import type { EnvironmentFiles } from '../../../ports/environment-files'
import type { DialogHost } from '../../../ports/host-dialog'
import type { Connection } from '../../../ports/connection'
import type { WindowRegistry } from '../../../ports/window-registry'
import type { IdeaDesignSystem } from '../../../../shared/studio/idea-design'
import { ideaDesignSystem } from '../../../studio'
import { generateIdea, ideaHistory, previousIdea, researchIdea, saveIdea } from '../../../studio-assistants'
import type { Terminals } from '../../../terminal'
import type { AppRouter } from '../../sender'
import { environmentPathIn } from '../../routes/window'
import type { Turns } from './turns'
import type { ModelSources } from '../../../studio-assistants'
import { proposeModel } from './model-proposals'

interface Parts extends ModelSources {
  provider: AgentProvider | undefined
  lease: Terminals['withBackgroundLease']
  registry: Pick<WindowRegistry, 'environmentOf'>
  scopeOf: ScopeOf
  files: EnvironmentFiles
  dialog: Pick<DialogHost, 'message'>
  /** Die Prompttexte der Studio-Wege und des Workflow-Assistenten (cli-aufrufe/22). */
  promptText: PromptTextOf
  /** Die laufenden Züge über alle Fenster (`./turns.ts`); ohne zählt niemand mit. */
  turns?: Pick<Turns, 'track'>
}

type Task = 'generate' | 'research'
interface Grant {
  request: IdeaRequest
  root: AbsolutePath
  stop: AbortController
  /** Je Teilaufgabe eine Freigabe. */
  permits: Partial<Record<Task, OncePermit<Task>>>
  running: Set<Task>
}
/** So lange nach der Zustimmung darf eine Teilaufgabe beginnen. */
const PERMIT_MS = 60_000
/** So viele Zustimmungen hält eine Seite zugleich. */
const MOST_GRANTS = 8
const waits = ({ permits }: Grant) => Object.values(permits).some((permit) => permit.open())
const cancelled = { reason: 'cancelled' } as const

/** Das gewählte Designsystem (D12, D19), oder warum es nicht geht; „Keins“ ergibt keins. */
async function designSystemOf(
  files: EnvironmentFiles,
  root: AbsolutePath,
  request: IdeaRequest
): Promise<{ system?: IdeaDesignSystem } | IdeaFailure> {
  if (!request.designSystem) return {}
  const system = await ideaDesignSystem(files, root, request.designSystem)
  return 'reason' in system ? system : { system }
}

/** Freigabe und Abbruch gehören zur Seite. Jede Teilaufgabe darf genau einmal starten. */
function createGrants(turns?: Pick<Turns, 'track'>) {
  const lifetime = new AbortController()
  const jobs = new Map<string, Grant>()
  function cancel(id: string) {
    jobs.get(id)?.stop.abort()
    jobs.delete(id)
  }
  function approve(request: IdeaRequest, root: AbsolutePath) {
    for (const [id, grant] of jobs) if (!grant.running.size && !waits(grant)) cancel(id)
    if (jobs.size >= MOST_GRANTS) return { reason: 'busy' } as const
    const id = randomUUID()
    jobs.set(id, {
      request,
      root,
      permits: {
        generate: oncePermit('generate', PERMIT_MS),
        ...(request.research && { research: oncePermit('research', PERMIT_MS) })
      },
      stop: new AbortController(),
      running: new Set()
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
    if (!job || !current(job.root) || !job.permits[task]?.take()) return cancelled
    job.running.add(task)
    const untrack = turns?.track(job.stop, job.root)
    try {
      const result = await work(job)
      return current(job.root) && !job.stop.signal.aborted ? result : cancelled
    } finally {
      untrack?.()
      job.running.delete(task)
      if (!waits(job) && !job.running.size) jobs.delete(id)
    }
  }
  return {
    async proposal<T>(root: AbsolutePath, work: (signal: AbortSignal) => Promise<T>) {
      const stop = new AbortController()
      const untrack = turns?.track(stop, root)
      try {
        return await work(AbortSignal.any([lifetime.signal, stop.signal]))
      } finally {
        untrack?.()
      }
    },
    approve,
    run,
    cancel,
    dispose() {
      lifetime.abort()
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
    return { grants: windows.of(scope, () => createGrants(parts.turns)), current }
  }
  return router.area(ideation, {
    proposals(input, page) {
      const { grants, current } = context(page)
      const root = registry.environmentOf(page)?.path
      if (!root || root !== input.environment) return { reason: 'denied' as const }
      return grants.proposal(root, (signal) => proposeModel(parts, page, root, input, signal, () => current(root)))
    },
    async start(request, page) {
      if (Boolean(request.parent) !== Boolean(request.feedback)) return { reason: 'invalid' }
      if (!parts.provider?.turns) return { reason: 'unavailable' }
      const root = path(page)
      // Vor der Freigabe: Ein zu großes oder ungültiges Designsystem fragt gar nicht erst (D12).
      const system = await designSystemOf(files, root, request)
      if ('reason' in system) return system
      const { grants, current } = context(page)
      const labels = messages().studioAssistants.ideaConsent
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
        const chosen = await designSystemOf(files, root, request)
        if ('reason' in chosen) return chosen
        if (!valid()) return cancelled
        const output = await generateIdea(parts, root, request, previous.html, stop.signal, chosen.system)
        if ('reason' in output) return output
        return saveIdea(files, root, randomUUID(), request, output.html, valid, chosen.system?.guidanceHash)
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

import type { PromptTextOf } from '../../../../shared/prompts/text-of'
import type { AbsolutePath } from '../../../../shared/brands'
import { interviews } from '../../../../shared/contract/interviews'
import { messages } from '../../../../shared/i18n/current'
import { WindowPart, type ScopeOf } from '../../../page/connection-scope'
import type { AgentProvider } from '../../../ports/agent-provider'
import type { ResearchProfile } from '../../../ports/research-profile'
import type { DialogHost } from '../../../ports/host-dialog'
import type { WindowConnection } from '../../../ports/connection'
import type { WindowRegistry } from '../../../ports/window-registry'
import { interviewStore, interviewTurn } from '../../../studio-assistants'
import type { Terminals } from '../../../terminal'
import type { AppRouter } from '../../sender'
import type { Turns } from './turns'

interface Parts {
  provider: AgentProvider | undefined
  lease: Terminals['withBackgroundLease']
  registry: Pick<WindowRegistry, 'environmentOf'>
  scopeOf: ScopeOf
  dialog: Pick<DialogHost, 'message'>
  /** Die Prompttexte der Studio-Wege und des Workflow-Assistenten (cli-aufrufe/22). */
  promptText: PromptTextOf
  /** Die laufenden Züge über alle Fenster (`./turns.ts`); ohne zählt niemand mit. */
  turns?: Pick<Turns, 'track'>
}

const unavailable = { reason: 'unavailable' } as const
const cancelled = { reason: 'cancelled' } as const
function jobs() {
  const running = new Map<string, AbortController>()
  return {
    running,
    dispose() {
      for (const stop of running.values()) stop.abort()
    }
  }
}
interface Turn {
  path: AbsolutePath
  page: WindowConnection
  id: string
  revision: number
  critique: boolean
  signal: AbortSignal
  current: () => boolean
}

async function ask(parts: Parts, data: ResearchProfile, turn: Turn) {
  const { path, page, id, revision, critique, signal, current } = turn
  const provider = parts.provider
  if (!provider?.turns) return unavailable
  const store = interviewStore(data, path)
  const access = store.authorize(id, provider.id, revision, false, critique)
  if ('reason' in access) return access
  if (!access.approved) {
    const labels = messages().studioAssistants.interviewConsent
    const decision = await parts.dialog.message(page, {
      kind: 'question',
      message: labels.title,
      detail: [labels.detail, provider.id, path, access.talk.turns[0]?.text].join('\n\n'),
      buttons: [labels.cancel, labels.allow],
      defaultId: 0,
      cancelId: 0
    })
    if (!current()) return cancelled
    if (decision !== 1) return { reason: 'denied' } as const
    const approved = store.authorize(id, provider.id, revision, true, critique)
    if ('reason' in approved) return approved
  }
  const result = await interviewTurn(
    { provider, lease: parts.lease, promptText: parts.promptText },
    path,
    access.talk,
    access.initiative,
    signal,
    critique
  )
  return current() ? result : cancelled
}

export function routeInterviews(router: AppRouter, parts: Parts, data: ResearchProfile) {
  const windows = new WindowPart<ReturnType<typeof jobs>>()
  function match(page: WindowConnection, environment: string) {
    const path = parts.registry.environmentOf(page)?.path
    return path === environment ? path : undefined
  }
  return router.area(interviews, {
    load({ environment }, page) {
      const path = match(page, environment)
      return path ? interviewStore(data, path).load() : unavailable
    },
    save(request, page) {
      const path = match(page, request.environment)
      return path ? interviewStore(data, path).save(request) : unavailable
    },
    async ask({ environment, id, revision, critique = false }, page) {
      const path = match(page, environment)
      const scope = parts.scopeOf(page)
      if (!path || !scope.alive) return unavailable
      const { running } = windows.of(scope, jobs)
      if (running.has(id)) return { reason: 'busy' }
      const stop = new AbortController()
      const current = () => scope.alive && !stop.signal.aborted && match(page, environment) === path
      running.set(id, stop)
      const untrack = parts.turns?.track(stop, path)
      try {
        return await ask(parts, data, { path, page, id, revision, critique, signal: stop.signal, current })
      } finally {
        running.delete(id)
        untrack?.()
      }
    },
    cancel({ environment, id }, page) {
      if (match(page, environment)) windows.of(parts.scopeOf(page), jobs).running.get(id)?.abort()
    }
  })
}

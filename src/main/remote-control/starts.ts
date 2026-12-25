/**
 * Was das Handy für eine neue Session sieht und aufruft (remote-control/10): die offenen Projekte, das Angebot des
 * Rechners je Projekt und der Start. Die Regeln des Starts stehen in `session-start.ts`; hier werden aus Kennungen
 * des Handys Projekte des Rechners, ohne ihm Pfade zu nennen.
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { RemoteOffer, RemoteRow, RemoteStart, RemoteStarted } from '../../shared/remote'
import { shortMemory } from '../../shared/util/short-memory'
import type { RemoteStarts } from '../ports/remote-control'
import type { OpenEnvironment } from '../ports/window-registry'
import type { NativeSessions } from '../sessions'
import type { ContextGate } from '../work-contexts'
import type { ContinuationSource, remoteContinuation } from './continuation'
import type { RemoteSources } from './sources'
import { remoteProviders } from './offer'
import type { openProjectIds } from './phone-ids'
import type { PullStart } from './pull-sessions'
import type { remoteSessions } from './visible-sessions'
import { sessionStarter } from './session-start'

interface StartsParts {
  sessions: NativeSessions
  sources: RemoteSources
  remote: Pick<ReturnType<typeof remoteSessions>, 'pageOf'>
  projects: ReturnType<typeof openProjectIds>
  /** Ob die Freigabe noch läuft. */
  current: () => boolean
  gate?: ContextGate | undefined
  begun(environment: OpenEnvironment, id: SessionId): RemoteRow | undefined
  /** Die erste Nachricht aus der Session, die der neue Chat fortsetzt. */
  continued: ReturnType<typeof remoteContinuation>
  /** Ort und Verknüpfung einer Session, die in einem Pull Request beginnt. */
  inPull(id: string, root: AbsolutePath): PullStart
}

/** So lange gilt ein gelesenes Angebot: Das Handy fragt nach, während die Anbieter noch antworten. */
const FRESH_MS = 5000

export function remoteStarts(parts: StartsParts): RemoteStarts {
  const { sessions, sources, remote, projects, current, gate, begun, continued, inPull } = parts
  const { account, worktrees } = sources.start
  const providers = remoteProviders(sessions, account)
  const starter = sessionStarter({
    sessions,
    providers,
    worktrees,
    platform: sources.pathPlatform,
    pageOf: (root) => (current() ? remote.pageOf(root) : undefined),
    gate,
    log: sources.log
  })
  const reading = shortMemory<RemoteOffer>(() => FRESH_MS, sources.clock.now)

  async function read(root: AbsolutePath): Promise<RemoteOffer> {
    const [worktree, offered] = await Promise.all([worktrees.available(root).catch(() => false), providers.list(root)])
    return { worktree, providers: offered }
  }
  const messageOf = (root: AbsolutePath, prompt: string, source: ContinuationSource | undefined) => async () =>
    source ? continued(source, root, prompt) : { value: prompt }

  async function start(input: RemoteStart, authorized: () => boolean): Promise<RemoteStarted> {
    const environment = projects.projectOf(input.project)
    if (!environment) return { reason: 'closed' }
    const { request, provider, model, effort, profile, folder } = input
    const root = environment.path
    const pull = typeof folder === 'object' ? inPull(folder.pull, root) : undefined
    const place = pull
      ? ({ kind: 'existing', find: pull.find } as const)
      : ({ kind: folder === 'worktree' ? 'new-worktree' : 'main' } as const)
    const prompt = messageOf(root, input.prompt, input.source)
    const order = { request, root, provider, model, effort, profile, place, prompt, link: pull?.link }
    const started = await starter.begin(order, authorized)
    if ('reason' in started) return started
    const row = begun(environment, started.value)
    return row ? { row, ...(started.unlinked && { unlinked: true }) } : { reason: 'failed' }
  }

  return {
    projects: projects.list,
    async offer(id) {
      const environment = projects.projectOf(id)
      return environment && reading(environment.path, () => read(environment.path))
    },
    start
  }
}

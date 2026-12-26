/**
 * Was das Handy für eine neue Session sieht und aufruft (remote-control/10): die offenen Projekte, das Angebot des
 * Rechners je Projekt und der Start. Die Regeln des Starts stehen in `session-start.ts`; hier werden aus Kennungen
 * des Handys Projekte des Rechners, ohne ihm Pfade zu nennen.
 */
import { createHash } from 'node:crypto'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { composeIdea } from '../../shared/prompts/idea'
import type { RemoteOffer, RemoteRow, RemoteStart, RemoteStarted, RemoteStartRefusal } from '../../shared/remote'
import { ideaArea, type NativeIdea } from '../../shared/sessions/native-idea'
import { sameFolder } from '../../shared/path-containment'
import { shortMemory } from '../../shared/util/short-memory'
import type { RemoteStarts } from '../ports/remote-control'
import type { OpenEnvironment } from '../ports/window-registry'
import type { NativeSessions } from '../sessions'
import type { ContextGate } from '../work-contexts'
import type { remoteBranches } from './branches'
import type { remoteContinuation } from './continuation'
import type { RemoteSources } from './sources'
import { remoteProviders } from './offer'
import type { projectIds } from './phone-ids'
import type { BesideStart, PullStart } from './pull-sessions'
import type { remoteSessions } from './visible-sessions'
import { sessionStarter, type FirstMessage } from './session-start'

interface StartsParts {
  sessions: NativeSessions
  sources: RemoteSources
  remote: Pick<ReturnType<typeof remoteSessions>, 'pageOf'>
  projects: ReturnType<typeof projectIds>
  /** Ob die Freigabe noch läuft. */
  current: () => boolean
  gate?: ContextGate | undefined
  begun(environment: OpenEnvironment, id: SessionId): RemoteRow | undefined
  /** Die erste Nachricht aus der Session, die der neue Chat fortsetzt. */
  continued: ReturnType<typeof remoteContinuation>
  /** Die erste Nachricht eines Zweigs. */
  branched: ReturnType<typeof remoteBranches>
  /** Der Ordner des Chats mit dieser Kennung, solange es ihn gibt. */
  folderOf(id: string): AbsolutePath | undefined
  /** Ob neben diesem Chat jemand beginnen darf. */
  besideOf(id: string): BesideStart | undefined
  /** Ort und Verknüpfung einer Session, die in einem Pull Request beginnt. */
  inPull(id: string, root: AbsolutePath, question?: string): PullStart
}

/** So lange gilt ein gelesenes Angebot: Das Handy fragt nach, während die Anbieter noch antworten. */
const FRESH_MS = 5000

/**
 * Aus Text und Herkunft statt gewürfelt: Wer dieselbe Idee nach einem Fehler noch einmal schickt, bekommt denselben
 * Worktree; zwei Konzepte aus verschiedenen Zweigen bekommen auch ohne eigenen Text verschiedene.
 */
const markOf = ({ prompt, branches }: RemoteStart): string => {
  const from = branches ? JSON.stringify(branches) : ''
  return createHash('sha256')
    .update(prompt + from)
    .digest('hex')
    .slice(0, 4)
}

function placeOf(folder: RemoteStart['folder'], idea: NativeIdea | undefined) {
  if (idea) return { kind: 'new-worktree', idea } as const
  return { kind: folder === 'worktree' ? 'new-worktree' : 'main' } as const
}

export function remoteStarts(parts: StartsParts): RemoteStarts {
  const { sessions, sources, remote, projects, current, gate, begun, continued, branched, folderOf, besideOf, inPull } =
    parts
  const { account, worktrees } = sources.start
  const providers = remoteProviders(sessions, account)
  const starter = sessionStarter({
    sessions,
    providers,
    worktrees,
    platform: sources.pathPlatform,
    pageOf: (root) => (current() ? remote.pageOf(root) : undefined),
    gate,
    promptText: sources.promptText,
    log: sources.log
  })
  const reading = shortMemory<RemoteOffer>(() => FRESH_MS, sources.clock.now)

  async function read(root: AbsolutePath): Promise<RemoteOffer> {
    const [worktree, offered, folders] = await Promise.all([
      worktrees.available(root).catch(() => false),
      providers.list(root),
      sessions.folders(root).catch(() => undefined)
    ])
    const listed = folders && 'value' in folders ? folders.value : []
    const shared = listed.some(({ path, busy }) => busy && sameFolder(path, root, sources.pathPlatform))
    return { worktree, ...(shared && { shared: true as const }), providers: offered }
  }
  const messageOf =
    (
      root: AbsolutePath,
      { prompt, source, branches }: RemoteStart,
      idea: NativeIdea | undefined,
      answers?: PullStart
    ) =>
    async (): Promise<FirstMessage | RemoteStartRefusal> => {
      if (answers) return answers.message(prompt)
      const first = branches
        ? branched(branches, root, prompt)
        : source
          ? await continued(source, root, prompt)
          : { value: prompt }
      if (!idea || 'reason' in first) return first
      return { ...first, value: composeIdea(first.value, idea.area, sources.promptText) }
    }

  async function start(input: RemoteStart, authorized: () => boolean): Promise<RemoteStarted> {
    const environment = projects.projectOf(input.project)
    if (!environment) return { reason: 'closed' }
    const { request, provider, model, effort, profile, folder, images, files } = input
    const root = environment.path
    const pull = typeof folder === 'object' ? inPull(folder.pull, root, folder.question) : undefined
    const answers = typeof folder === 'object' && folder.question !== undefined ? pull : undefined
    const idea = folder === 'idea' ? { area: ideaArea(input.prompt, markOf(input)) } : undefined
    // Der Agent einer Idee schreibt Plan und Tickets, der einer Antwort das Ticket; nur lesend entstünde nichts.
    if ((idea || answers) && profile === 'read-only') return { reason: 'changed' }
    // Ein Zweig arbeitet im Ordner seines Vorgängers; mehrere haben keinen gemeinsamen.
    if (folder === 'branch' && input.branches?.length !== 1) return { reason: 'changed' }
    if (input.branches && (pull || input.source)) return { reason: 'changed' }
    const near = folder === 'branch' ? besideOf(input.branches?.[0]?.session ?? '') : undefined
    const beside = async () => {
      const refused = await near?.refusal()
      if (refused) return refused
      const value = folderOf(input.branches?.[0]?.session ?? '')
      return value ? { value } : ({ reason: 'changed' } as const)
    }
    const place = pull
      ? ({ kind: 'existing', find: pull.find, alone: !!answers } as const)
      : folder === 'branch'
        ? ({ kind: 'existing', find: beside } as const)
        : placeOf(folder, idea)
    const prompt = messageOf(root, input, idea, answers)
    const choice = { provider, model, effort, profile, images, files }
    const order = { request, root, ...choice, place, tree: !pull && !input.source, prompt, link: pull?.link }
    const release = (pull ?? near)?.hold()
    const started = await starter.begin(order, authorized).finally(() => release?.())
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

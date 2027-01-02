/**
 * Der Rechner hinter den Autopiloten der Tests (workflows/74): Git mit einem Remote und Worktrees im Speicher, die CLI
 * und ihre Sessions. Alles darüber ist echt: Worktree des Pull Requests, Belegung der Ordner, Start der Session.
 */
import { vi } from 'vitest'
import { claudeCli } from '@src/main/adapters/claude-cli'
import { nativeOccupancy } from '@src/main/app/native-lifecycle'
import { withWorkflowActors } from '@src/main/app/workflow-actors'
import { createNativeFolders } from '@src/main/git'
import type { RouteDependencies } from '@src/main/ipc/routes/all'
import type { GitWorkflow } from '@src/main/ports/git'
import type { WindowConnection } from '@src/main/ports/connection'
import type { WorkflowProfile } from '@src/main/ports/workflow-profile'
import { pendingBackground } from '@src/main/sessions/background-writer'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { targets } from '@src/shared/provider-settings'
import type { Session } from '@src/shared/session'
import type { PathOverrides } from '@src/shared/cli-calls/types'
import { cliCallsOn } from '@tests/fakes/cli-calls'
import { fakeGit } from '@tests/fakes/git'
import { memoryFiles } from '@tests/fakes/memory-files'
import { aid, sid } from '@tests/fakes/session-id'
import { fakeSetupShell } from '@tests/fakes/setup-shell'
import { session as listed } from '../../../builders'
import { dependencies } from '../../sessions/new-session-fakes'

/** Was sich von Test zu Test ändert. */
export interface World {
  /** Der Commit jedes Branches, hier und auf `origin`. */
  head: string | undefined
  /** Die Branches auf `origin`. */
  branches: () => readonly string[]
  /** Ein Flag, das der Nutzer gesetzt hat und Minimap selbst braucht. */
  extra?: string[] | undefined
  /** Ob der Anbieter bereit ist; ohne Angabe ja. */
  checking?: boolean | undefined
  /** Der Stand der Sessions ist nicht lesbar: kurz nach dem Start der App, oder `claude agents` scheitert. */
  blind?: boolean | undefined
  /** Das Repo setzt eigene Hooks. */
  hooks?: boolean | undefined
  /** Das Fenster der Umgebung ist zu oder zeigt eine andere. */
  gone: boolean
}

const STATUS = { working: 'running', asking: 'needs-you', resting: 'free' } as const

function sessionsOf() {
  const rows: Session[] = []
  const started: { attachId: ReturnType<typeof aid>; row: Session }[] = []
  const background = pendingBackground('posix')
  return {
    rows,
    hold: background.hold,
    start(cwd: AbsolutePath) {
      const number = started.length + 1
      const row = listed({
        id: sid('session-' + number),
        cwd,
        worktree: cwd,
        location: 'background',
        status: 'running',
        lastActivity: Date.now()
      })
      rows.push(row)
      const attachId = aid('aaaa000' + number)
      started.push({ attachId, row })
      return attachId
    },
    idOf: async (attachId: string) => started.find((one) => one.attachId === attachId)?.row.id,
    /** Die Liste der CLI: Was sie zeigt, hält den Ordner ab jetzt selbst. */
    async list() {
      const live = new Map(
        started.map(({ attachId, row: { id, cwd, location } }) => [id, { attachId, location, cwd: absolutePath(cwd) }])
      )
      await background.begin()(live, async () => [])
      return rows
    },
    /** Die Session steht nicht mehr in der Liste. */
    forget: () => void rows.pop(),
    /** Was die Session gerade tut; ohne Stelle die jüngste. */
    set(activity: keyof typeof STATUS, index = -1) {
      const last = rows.at(index)
      if (last) Object.assign(last, { status: STATUS[activity], lastActivity: Date.now() })
    }
  }
}

/** `trees`: die Worktrees je Branch; sie überstehen einen Neustart der App. */
export function computer(
  root: AbsolutePath,
  world: World,
  data: WorkflowProfile,
  page: WindowConnection,
  trees: Map<string, AbsolutePath>
) {
  const sessions = sessionsOf()
  const found = (value: string | undefined) => (value === undefined ? ({ reason: 'exit' } as const) : { value })
  const git: GitWorkflow = {
    ...fakeGit().workflow,
    safe: async () => ({ value: !world.hooks }),
    head: async () => found(world.head),
    fetchBranch: async (_, branch) => found(world.branches().includes(branch) ? '' : undefined),
    remoteTip: async (_, branch) => found(world.branches().includes(branch) ? 'a'.repeat(40) : undefined),
    tip: async (_, branch) => found(trees.has(branch) ? 'a'.repeat(40) : undefined),
    isMerged: async () => ({ value: true }),
    status: async () => ({ value: `# branch.oid ${'a'.repeat(40)}\0` }),
    listWorktrees: async () => {
      const entries = [['main', root] as const, ...trees]
      const line = ([branch, path]: readonly [string, string]) =>
        `worktree ${path}\nHEAD ${'a'.repeat(40)}\nbranch refs/heads/${branch}\n`
      return { value: entries.map(line).join('\n') }
    }
  }
  const runClaude = vi.fn(async (_args: readonly string[], { cwd }: { cwd: string }) => {
    const attachId = sessions.start(absolutePath(cwd))
    return { stdout: `backgrounded · ${attachId}`, stderr: '', exitCode: 0 }
  })
  const start = dependencies(runClaude, sessions.idOf)
  const overrides = (): PathOverrides => ({ extra: world.extra ?? [] })
  const terminals = { ...start.terminals, isStartingIn: () => false, isResuming: () => false, isStopping: () => false }
  const list = {
    environmentSessions: sessions.list,
    statusKnown: () => !world.blind,
    holdBackground: sessions.hold,
    schedulePush: vi.fn(),
    isHiddenSession: async () => false
  }
  const files = memoryFiles({})
  const parts = {
    ...start,
    cli: claudeCli(cliCallsOn({ runClaude }, overrides)),
    platform: { id: 'linux', shellVariables: async () => ({}) },
    data: { ...start.data, autoModeHidden: async () => false },
    files: { ...files, folderAt: async () => ({ value: root }), kind: async () => 'folder' },
    git: { ...fakeGit(), workflow: git },
    list,
    terminals,
    nativeSessions: {
      ...createNativeFolders({
        platform: 'posix',
        realPath: async (path) => path,
        directoryId: async (path) => path,
        linked: async () => [...trees.values()],
        reserve: () => ({ dispose: () => undefined }),
        occupied: nativeOccupancy('posix', () => list, terminals, data)
      }),
      overview: { list: () => ({ sessions: [] }) }
    },
    worktrees: {
      ...start.worktrees,
      rootsOf: () => [...trees.values()],
      adopt: () => undefined,
      viewsOf: () => [],
      async create(_root: string, request: { pullRequestBranch?: string }) {
        const branch = request.pullRequestBranch ?? 'minimap/neu'
        const path = absolutePath(root + '.worktrees/' + branch.replaceAll('/', '-'))
        trees.set(branch, path)
        return { path, branch, base: 'main' }
      }
    },
    registry: {
      environmentOf: () => ({ path: root }),
      environmentPages: () => (world.gone ? [] : [{ page, environment: { path: root } }])
    },
    opener: { openEnvironments: () => (world.gone ? [] : [root]) },
    policy: { allows: () => true },
    providers: {
      targets: () => [targets.background],
      resolve: () => ({ instanceId: 'claude', terminal: { strategy: 'background', unattended: true } })
    },
    preferences: { get: () => ({ reason: 'storage' }) },
    claudeReady: { ready: () => !world.checking, checking: () => world.checking },
    scopes: { scopeOf: () => ({ alive: true }) },
    system: { dialog: {} },
    sessions: { resume: {} },
    prompts: { filled: catalogueTexts('de') },
    workflows: data
  } as unknown as RouteDependencies
  const actors = withWorkflowActors(parts, fakeSetupShell(), { realPath: async (path) => path }).workflowActors
  if (!actors) throw new Error('Ausführer fehlen')
  return { actors, sessions, runClaude }
}

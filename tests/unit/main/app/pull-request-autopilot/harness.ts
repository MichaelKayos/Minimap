/**
 * Ein Autopilot auf Pull Requests vom Lesen der Erweiterung bis zur Session (workflows/74). Ersetzt sind GitHub, Git, die
 * CLI und die Uhr (`computer.ts`); Ereignisse, Ablage, Auslöser, Lauf, Worktree, Belegung und Start der Session sind echt.
 */
import { freeTickets } from '@tests/fakes/ticket-claims'
import { vi } from 'vitest'
import { jsonPullRequests } from '@src/main/adapters/app-data/pull-request-profile'
import { jsonSettings } from '@src/main/adapters/app-data/settings'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { createPluginContributions } from '@src/main/ipc/plugins/contributions'
import { pullRequestsMain } from '@src/main/ipc/plugins/pull-requests'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import type { HaltSessions } from '@src/main/ports/halt-sessions'
import type { PullRequestGit } from '@src/main/ports/pull-request-git'
import type { WatchedPull } from '@src/main/ports/pull-request-watch'
import { localEvents } from '@src/main/page/local-events'
import { createSettings } from '@src/main/settings'
import { createRunMonitor, type createFastlane } from '@src/main/workflows'
import { absolutePath, type AbsolutePath, type EventId } from '@src/shared/brands'
import type { CoreEvent } from '@src/shared/contract/events'
import { pullRequests } from '@src/shared/contract/pull-requests'
import type { SettingValues } from '@src/shared/settings'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { fakeAppData, memoryAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { recordingEvents } from '@tests/fakes/event-sink'
import { fakeGit } from '@tests/fakes/git'
import { fakeGitHubClaims } from '@tests/fakes/github-claims'
import { memoryFiles } from '@tests/fakes/memory-files'
import { commitOf, labels, pull, pullsRead } from '@tests/fakes/watched-pulls'
import { routeHarness } from '@tests/support/route-harness'
import { computer } from './computer'
import { emptyListing } from '@tests/fakes/workflow-library'

const demo = absolutePath('/projects/demo')
export const tree = absolutePath('/projects/demo.worktrees/feature-2')
const settled = () => new Promise<void>((done) => setImmediate(done))
const shape = { x: 1, y: 1, width: 20, height: 30 }

const trigger = {
  kind: 'event',
  event: 'pull-requests.label-added',
  where: { label: 'ready-for-dev' },
  inputs: { pr: 'number' }
}
const job = { prompt: 'Setze PR {{start.pr}} um', rights: 'workspace', completion: 'confirmation' }

/** Was einen Neustart der App übersteht: ihre Ablage, das Journal der Ereignisse und die Worktrees von Git. */
export const machine = (label = 'Büro') => ({
  ...memoryAppData(),
  /** Kennung und Name für seine Ansprüche (workflows/85). */
  identity: { machineId: 'id-' + label, label },
  journal: [] as CoreEvent[],
  boots: 0,
  trees: new Map<string, AbsolutePath>(),
  /** Die Sessions, die ein Halt beendete (workflows/84). */
  ended: new Set<string>()
})

interface Setup {
  /** Die eingeschalteten Workflows; ohne Angabe der eine von `workflow`. */
  readonly definitions?: readonly WorkflowDefinition[]
  /** Derselbe Rechner nach einem Neustart: Was schon eingeschaltet ist, bleibt es. */
  readonly machine?: ReturnType<typeof machine>
  /** GitHub mit den Ansprüchen; zwei Rechner teilen sich eines. */
  readonly github?: ReturnType<typeof fakeGitHubClaims>
  /** Was das erste Lesen auf GitHub findet. */
  readonly pulls?: WatchedPull[]
  /** Einstellungen des Agentenschritts, die von `job` abweichen. */
  readonly step?: Record<string, unknown>
  readonly on?: Record<string, unknown>
  readonly parallel?: number
  readonly startsPerDay?: number
  /** „Vorhandene aufnehmen“ (workflows/86). */
  readonly existing?: boolean
  readonly settings?: Partial<Pick<SettingValues, 'pullRequestsAtOnce'>>
  /** Das erste Lesen scheitert. */
  readonly offline?: boolean
  readonly unattended?: boolean
  /** Der Ordner der Umgebung; ohne Angabe `/projects/demo`. */
  readonly root?: AbsolutePath
  /** Die Fastlane des Rechners (workflows/88), eine für alle seine Umgebungen. */
  readonly fastlane?: ReturnType<typeof createFastlane>
  /** Ob das Feature in diesem Ordner Vorrang hat. */
  readonly feature?: (folder: string) => Promise<boolean | undefined>
  /** Dateien der Umgebung, etwa Datensätze der Pull Requests. */
  readonly files?: Record<string, string>
}
const workflow = ({ step, on }: Setup): WorkflowDefinition => ({
  id: 'umsetzen',
  version: 'v1',
  name: 'Umsetzen',
  settings: { startFields: [{ name: 'pr', type: 'string', required: true }] },
  nodes: [
    {
      ...shape,
      id: 'start',
      kind: 'start',
      settings: { trigger: { ...trigger, ...on } }
    },
    { ...shape, id: 'job', kind: 'prompt', settings: { ...job, ...step } },
    { ...shape, id: 'end', kind: 'end' }
  ],
  lanes: [],
  flows: [
    { id: 'one', sourceId: 'start', targetId: 'job' },
    { id: 'two', sourceId: 'job', targetId: 'end' }
  ]
})

/** Was ein Test nicht nennt. */
const given = (options: Setup) => ({
  ...{ definitions: [workflow(options)], machine: machine(), root: demo, pulls: [pull(2), pull(3)] },
  ...{ github: fakeGitHubClaims(), files: {} },
  ...options,
  settings: { pullRequestsAtOnce: 3, ...options.settings }
})

export async function setUp(options: Setup = {}) {
  const { definitions, machine: known, root, pulls, github, files, settings: chosen } = given(options)
  const { appData, journal } = known
  const log = { error: vi.fn(), info: vi.fn() }
  const events = recordingEvents('boot' + ++known.boots)
  const local = localEvents(vi.fn())
  const workflows = jsonWorkflows(appData)
  const world = {
    pulls,
    login: 'kim' as string | null,
    loading: false,
    /** Das Fenster ist zu; dem Monitor gehört die Umgebung dann nicht. */
    gone: false,
    /** Vor jedem Lesen der Definitionen, etwa um dabei das Fenster zu schließen. */
    reading: (): void => undefined,
    /** Die Fassung steht nicht mehr in ihrer Datei. */
    missing: false,
    /** Was die jüngste Session tut; jede frühere bleibt, wie sie war. */
    set session(activity: 'working' | 'asking' | 'resting') {
      machinery.sessions.set(activity)
    },
    /** Der Commit im Worktree des Laufs. */
    head: commitOf('a') as string | undefined,
    branches: () => ['main', ...world.pulls.map(({ branch }) => branch)],
    extra: undefined as string[] | undefined,
    checking: false,
    blind: false,
    hooks: false,
    /** Die Erweiterung, von der die Ereignisse kommen, ist an. */
    accepting: true
  }
  const page = Object.assign(fakePage(1), { isLoading: () => world.loading })
  const machinery = computer(root, world, workflows, page, known.trees)
  const { actors, sessions, runClaude: start } = machinery
  const shown = { path: root, name: 'demo' }
  // Wie das Register der App: Ein geschlossenes Fenster steht nirgends mehr.
  const pages = () => (world.gone ? [] : [{ page, environment: shown }])
  const watched = vi.fn<PullRequestGit['watched']>(async (_root, known) => {
    if (options.offline) return { reason: 'offline' }
    // Wie GitHub: einen geschlossenen nennt es nur, wenn er neu ist oder jemand nach ihm fragt.
    const named = ({ open, number }: WatchedPull) =>
      open || (!!known && (known.open.includes(number) || number > known.highest))
    const highest = Math.max(known?.highest ?? 0, ...world.pulls.map(({ number }) => number))
    return pullsRead(world.pulls.filter(named), highest, world.login)
  })
  const remote = github.remote()
  const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
  settings.set('pullRequestsAtOnce', chosen.pullRequestsAtOnce)
  const parts = {
    settings,
    git: fakeGit(),
    files: memoryFiles(files),
    prProfile: jsonPullRequests(appData),
    workflows,
    workContexts: { projectId: async () => ({ value: 'project' }) },
    ports: { pullRequestGit: { watched, claims: async () => ({ value: remote }) } },
    machine: { identity: () => known.identity },
    autopilot: { touch: vi.fn() },
    registry: { environmentOf: () => shown, environmentPages: pages }
  }
  const sink = {
    publish: ((name: never, payload: never) => {
      events.publish(name, payload)
      relay()
    }) as typeof events.publish,
    publishPlugin(name: string, payload: unknown) {
      const refused = events.publishPlugin(name, payload)
      relay()
      return refused
    }
  }
  function relay() {
    const last = events.events.at(-1)
    if (!last || journal.includes(last)) return
    journal.push(last)
    local.deliver(last)
  }
  const contributions = createPluginContributions(log)
  const feed = { on: local.on, since: async () => ({ events: [], more: false }) }
  const route = routeHarness((router) =>
    switchMainPlugins([pullRequestsMain], router, parts as never, log, { settings, events: sink, contributions, feed })
  )
  /** Beendet und weckt die Sessions angehaltener Läufe, in dieser Folge. */
  const halting = { log: [] as string[], standing: 'running' as Awaited<ReturnType<HaltSessions['look']>> }
  const { ended } = known
  const haltSessions: HaltSessions = {
    look: async (_, id) => (ended.has(id) ? 'ended' : halting.standing),
    async end(id) {
      ended.add(id)
      halting.log.push('end ' + id)
      return 'ended'
    },
    async wake({ sessionId }) {
      ended.delete(sessionId)
      halting.log.push('wake ' + sessionId)
      return 'woken'
    }
  }
  const sources = { facts: () => contributions.pullRequestFacts(), claims: () => contributions.pullRequestClaims() }
  const seat = () =>
    options.fastlane?.seat({
      ...sources,
      environment: root,
      page: () => (world.gone ? undefined : page),
      feature: options.feature
    })
  const prepareWorkspace = vi.fn(actors.prepareWorkspace)
  const changed = vi.fn<(runId: string) => void>()
  const open = () =>
    createRunMonitor({
      claimTicket: freeTickets,
      data: workflows,
      environment: root,
      library: {
        async list() {
          world.reading()
          return emptyListing()
        },
        async version({ id }) {
          world.reading()
          const definition = definitions.find((one) => one.id === id)
          if (!definition || world.missing) return { reason: 'missing', entry: id }
          return { definition, file: id + '.bpmn', revision: 'r1', metadata: { targetNamespace: 't' } }
        }
      },
      executors: actors.executors,
      prepareWorkspace,
      events: sink,
      authority: actors.authority,
      changed,
      triggers: {
        now: Date.now,
        read: async () => undefined,
        latest: () => events.events.at(-1)?.id,
        since,
        accepts: () => world.accepting
      },
      ...sources,
      lane: seat(),
      haltSessions,
      owns: (sender) => sender === page && !world.gone,
      unattended: (asked) => (options.unattended ?? true) && actors.unattended?.(root, asked) === true,
      checking: actors.checking,
      sessionActivity: actors.sessionActivity
    })
  /** Wie das Journal: alles nach dem Cursor, auch über einen Neustart. */
  async function since(cursor: EventId | undefined, keep = (_event: CoreEvent) => true) {
    const at = journal.findIndex(({ id }) => id === cursor)
    if (cursor && at < 0) return { reason: 'expired' } as const
    return { events: journal.slice(at + 1).filter(keep), more: false }
  }
  const app = { monitor: open() }
  const woken: Promise<void>[] = []
  local.every((event: CoreEvent) => void woken.push(app.monitor.wake(event, page)))
  const opened = contributions.environmentOpened(root)
  // Wie in der App: Vor jeder Aktivierung gab es schon ein Ereignis, ihr Cursor steht darauf.
  sink.publish('environment.opened', { environment: root })
  async function inputOf(id: string) {
    const live = await app.monitor.preview({ id, version: 'v1' })
    if ('reason' in live) throw new Error(live.reason)
    const { plan } = live
    return { plan, keys: plan.permissions.map(({ key }) => key), values: {} }
  }
  /** Schaltet ein, was nach einem Neustart nicht schon eingeschaltet ist. */
  async function activateAll() {
    const active = app.monitor.triggers.status()
    const on = 'reason' in active ? [] : active.entries.map(({ id }) => id)
    const answers = []
    const { parallel, startsPerDay, existing } = options
    for (const { id } of definitions)
      if (!on.includes(id))
        answers.push(await app.monitor.triggers.activate({ ...(await inputOf(id)), parallel, startsPerDay, existing }))
    return answers
  }
  const activated = await activateAll()
  await settled()
  /** Der nächste Durchgang liest diese Pull Requests; danach ist jedes Ereignis verarbeitet. */
  async function read(...pulls: WatchedPull[]) {
    world.pulls = pulls
    await route.call(pullRequests.readNow, undefined, page)
    await Promise.all(woken)
    await settled()
  }
  const runs = () => {
    const listed = app.monitor.list()
    if ('reason' in listed) throw new Error(listed.reason)
    return listed.items.map(({ run }) => run)
  }
  async function tick() {
    await app.monitor.tick(page)
    await settled()
  }
  /** Das Label ein weiteres Mal: Erst fehlt es, dann ist es wieder da. */
  async function label(number: number, changes: Partial<WatchedPull> = {}) {
    const others = world.pulls.filter((entry) => entry.number !== number)
    await read(...others, pull(number, changes))
    await read(...others, pull(number, { ...changes, labels: labels('ready-for-dev') }))
  }
  function cancel(index = 0) {
    const run = runs()[index]
    const sequence = run?.checkpoints.at(-1)?.sequence
    if (!run || sequence === undefined) throw new Error('Lauf fehlt')
    return app.monitor.control({ kind: 'cancel', runId: run.runId, sequence }, page)
  }
  const row = () => {
    const status = app.monitor.triggers.status()
    return 'reason' in status ? undefined : status.entries[0]
  }
  /** Die App endet: Kein Takt liest mehr, und dem alten Monitor gehört nichts mehr. */
  function quit() {
    opened.dispose()
    world.gone = true
  }
  return {
    world,
    github,
    route,
    app,
    page,
    watched,
    quit,
    activated,
    input: await inputOf(definitions[0]?.id ?? ''),
    read,
    label,
    tick,
    runs,
    row,
    cancel,
    /** Jeder Aufruf der CLI: seine Argumente und sein Ordner. */
    start,
    sessions,
    halting,
    prepareWorkspace,
    /** Was die Ansicht neu liest: ein Lauf, oder ohne Kennung die Aktivierungen. */
    changed,
    /** Ein neuer Monitor auf derselben Ablage, wie nach einem Neustart der App. */
    restart: () => void (app.monitor = open())
  }
}

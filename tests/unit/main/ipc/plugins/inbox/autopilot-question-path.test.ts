// Der ganze Weg einer Rückfrage des Autopiloten (agent-inbox/13), ohne von Hand gebaute Zwischenstände: Die Zeile
// `**Frage:**` im Ticket geht durch Wächter, Veröffentlichung, Speicher und Koordinator, die Antwort durch die Aktion
// der Inbox bis zum Fortsetzen der Session. Echt sind Dateien, Koordinator, Lesemodell und Speicher; nachgebaut nur
// die Session und das Board.
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { inboxHost } from '@src/main/adapters/app-data/inbox-host'
import { createAutopilotQuestionStore } from '@src/main/adapters/app-data/question-store'
import { nodeGitFiles as gitFiles } from '@src/main/adapters/node-files/git-files'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import {
  createAutopilotQuestions,
  createInboxCoordinator,
  createInboxReadModel,
  createInboxThreadWriter,
  type AutopilotQuestionSessions
} from '@src/main/agent-inbox'
import { answerInboxQuestion } from '@src/main/agent-inbox/question-actions'
import { askedQuestions, decidingSessions, unsentDecisions } from '@src/main/autopilot'
import { createAutopilot } from '@src/main/autopilot/watcher'
import { autopilotAsks } from '@src/main/ipc/plugins/inbox/autopilot-asks'
import type { AutopilotQuestionRuns } from '@src/main/ports/autopilot-questions'
import type { WatchEvent } from '@src/main/ports/file-watcher'
import { DEFAULT_AUTOPILOT } from '@src/shared/autopilot/config'
import { inboxAttention } from '@src/shared/agent-inbox/questions'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { attachIdFrom } from '@src/shared/claude/claude-cli'
import { pathPlatformFor } from '@src/shared/path-containment'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { sid } from '@tests/fakes/session-id'
import { settled, ticket, world } from '../../../autopilot/watcher-world'

const attachId = attachIdFrom('frage13')!
const session = '00000000-0000-4000-8000-000000000001'
const decisions = { list: async () => [] }

let base: string
let root: AbsolutePath
const owned: { dispose(): unknown }[] = []

beforeEach(async () => {
  base = await realpath(await mkdtemp(join(tmpdir(), 'autopilot-frage-')))
  root = absolutePath(join(base, 'main'))
  await mkdir(join(root, '.git'), { recursive: true })
  await writeFile(join(root, '.git', 'HEAD'), 'ref: refs/heads/main\n')
})
afterEach(async () => {
  for (const part of owned.splice(0).reverse()) await part.dispose()
  await rm(base, { recursive: true, force: true })
})

/** Ein Prozess der App auf `data`; ein zweiter auf denselben Daten ist ein Neustart. */
function app(
  w: ReturnType<typeof world>,
  data: ReturnType<typeof memoryAppData>['appData'],
  register = (store: AutopilotQuestionRuns) => store.register
) {
  const platform = pathPlatformFor(process.platform === 'win32' ? 'win32' : 'linux')
  const log = { error: vi.fn() }
  const store = createAutopilotQuestionStore(data, log, platform)
  const writer = createInboxThreadWriter(files)
  const coordinator = createInboxCoordinator({
    host: inboxHost((...names) => absolutePath(join(base, 'userdata', ...names))),
    desktop: true,
    gitFiles,
    listWorktrees: async () => ({ value: `worktree ${root}\nHEAD ${'a'.repeat(40)}\nbranch refs/heads/main\n\n` }),
    trackedInbox: async () => ({ value: '' }),
    writer,
    files
  })
  let touched: (event: WatchEvent) => void = () => undefined
  const model = createInboxReadModel({
    files,
    watcher: {
      watch(_root, _rule, on) {
        touched = on
        on({ kind: 'ready' })
        return { close() {} }
      }
    },
    branchOf: async () => 'main',
    reconcile: coordinator.scan,
    log
  })
  const live = () => w.sessions[0]!
  const sent = vi.fn<(body: string | undefined) => void>()
  const sessions: AutopilotQuestionSessions = {
    lease: async (_id, work) => work(),
    takeOver: async (_id, work) => work(),
    isTyping: () => false,
    inspect: async () => {
      if (live().status === 'running') return { state: 'busy' }
      return { state: live().status === 'ended' ? 'stopped' : 'free', attachId }
    },
    resumable: async () => ({ value: true }),
    stop: async () => {
      live().status = 'ended'
      return { value: true }
    },
    resume: async (_root, run) => {
      sent(run.answer?.body)
      live().status = 'running'
      return { value: true }
    }
  }
  const questions = createAutopilotQuestions({ runs: store, sessions, inbox: model })
  const askQuestion = vi.fn(
    autopilotAsks({ coordinator, runs: { list: store.list, register: register(store) }, platform, log })
  )
  const autopilot = createAutopilot({
    ...w.deps,
    decidingSessions: (at) => decidingSessions(decisions, at, store),
    unsentDecisions: (at) => unsentDecisions(decisions, at, store),
    askedQuestions: (at) => askedQuestions(store, at),
    askQuestion
  })
  const following = model.subscribe(root, () => undefined)
  owned.push(coordinator, model, following, questions.follow(root))
  const read = async () => {
    touched({ kind: 'rescan' })
    return following.read()
  }
  return {
    autopilot,
    store,
    sent,
    askQuestion,
    read,
    open: () => autopilot.attach(root, fakePage(1)),
    async look() {
      autopilot.touch(root)
      await settled()
      return autopilot.stateOf(root).runs.at(-1)
    },
    /** Wartet auf eine Phase des Laufs; der Wächter der Dateien ist nachgebaut, darum stößt sie das Lesen an. */
    phase: (phase: string) =>
      vi.waitFor(
        async () => {
          await read()
          expect((await store.list(root)).at(-1)?.phase).toBe(phase)
        },
        { timeout: 15_000, interval: 100 }
      ),
    async answer(body: string) {
      const snapshot = await read()
      const [item] = inboxAttention(snapshot)
      return answerInboxQuestion(
        writer,
        root,
        snapshot,
        { threadId: item!.threadId, messageId: item!.messageId, action: { kind: 'answer', note: body } },
        questions,
        { coordinator, context: root, live: () => true, deliveries: [] }
      )
    }
  }
}

it('trägt die Zeile aus dem Ticket bis zur fortgesetzten Session, über einen Neustart, mit genau einer Antwort', async () => {
  const { appData } = memoryAppData()
  const w = world(appData)
  w.board.tickets = [ticket('01')]
  const first = app(w, appData)
  await first.autopilot.saveConfig(root, { ...DEFAULT_AUTOPILOT, on: true })
  first.open()
  await settled()
  w.succeed('01', session)
  await settled()
  w.tick(60_000)
  expect(await first.look()).toMatchObject({ result: 'running' })

  // Der Agent schreibt die Zeile und beendet seinen Zug.
  w.board.tickets = w.board.tickets.map((entry) => ({ ...entry, comments: '**Frage:** CSV oder JSON?\n\nMehr.' }))
  w.idle('01')
  await vi.waitFor(async () => expect((await first.look())?.result).toBe('deciding'), { timeout: 10_000 })
  await first.phase('waiting')
  const asked = await first.read()
  expect(inboxAttention(asked)).toHaveLength(1)
  expect(asked.threads[0]!.messages[0]).toMatchObject({
    from: 'agent:minimap-autopilot',
    to: ['human:owner'],
    kind: 'question',
    body: 'CSV oder JSON?'
  })
  expect((await first.look())?.question).toEqual({
    threadId: asked.threads[0]!.id,
    messageId: asked.threads[0]!.messages[0]!.id
  })

  // Neustart: dieselben Dateien, dasselbe Profil, neue Prozesse.
  for (const part of owned.splice(0).reverse()) await part.dispose()
  const second = app(w, appData)
  second.open()
  await settled()
  expect(await second.look()).toMatchObject({ result: 'deciding' })
  expect(second.askQuestion).not.toHaveBeenCalled()
  expect((await second.read()).threads).toHaveLength(1)

  expect(await second.answer('JSON')).toMatchObject({ ok: true })
  await second.phase('resumed')
  expect(await second.look()).toMatchObject({ result: 'running' })
  await second.read()
  await settled()
  expect(second.sent).toHaveBeenCalledExactlyOnceWith('JSON')
  expect(first.sent).not.toHaveBeenCalled()
}, 60_000)

it('stellt nach einem Abbruch zwischen Veröffentlichung und Anmeldung dieselbe Frage, nie eine zweite', async () => {
  const { appData } = memoryAppData()
  const w = world(appData)
  const ask = {
    ticket: ticket('01').path,
    title: 'T01',
    startedAt: 100,
    sessionId: sid(session),
    cwd: root,
    line: 1,
    text: 'CSV oder JSON?'
  }
  // Die App endet genau vor der Anmeldung: Die Frage steht, der Lauf nicht.
  const first = app(w, appData, () => async () => {
    throw new Error('beendet')
  })
  // Der Speicher nahm die Anmeldung gerade nicht an: Der Lauf bleibt offen, die nächste Lesung fragt wieder.
  expect(await first.askQuestion(root, ask)).toBe('later')
  const published = (await first.read()).threads
  expect(published).toHaveLength(1)
  expect(await first.store.list(root)).toEqual([])
  for (const part of owned.splice(0).reverse()) await part.dispose()

  const second = app(w, appData)
  expect(await second.askQuestion(root, ask)).toBe('asked')
  const { threads } = await second.read()
  expect(threads).toHaveLength(1)
  expect(threads[0]!.messages).toHaveLength(1)
  expect(await second.store.list(root)).toEqual([
    expect.objectContaining({ threadId: published[0]!.id, questionId: published[0]!.messages[0]!.id })
  ])
}, 60_000)

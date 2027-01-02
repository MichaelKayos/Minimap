/**
 * ADR 0048: das Löschen im Zusammenbau. Ordner und Daten echt in einem Temp-Ordner; Fenster, Terminals und Anbieter als
 * Attrappen.
 */
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonFolderData } from '@src/main/adapters/app-data/folder-data'
import { readMarkdownDraft, writeMarkdownDraft } from '@src/main/adapters/app-data/markdown-drafts'
import { jsonRecents } from '@src/main/adapters/app-data/recents'
import { sandboxFolders } from '@src/main/adapters/node-files/sandbox-folders'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { sandboxEndings, type RunningWork } from '@src/main/app/sandbox-deletion-parts'
import { APP_FILES } from '@src/main/ports/app-data'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import type { ListedAgent } from '@src/shared/claude/claude-cli'
import { sandboxMarkerText } from '@src/shared/sandbox/marker'
import { fakeSandboxGit } from '@tests/fakes/sandbox-git'
import { sid } from '@tests/fakes/session-id'
import { agent, changed, never, snapshot } from '../sandbox/deletion.testutil'
import { contentIn } from '@tests/fakes/app-data'

let temp: string
let box: AbsolutePath
beforeEach(async () => {
  temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-sandbox-parts-')))
  box = absolutePath(join(temp, 'userData', 'Sandboxes', 'sandbox-abc234'))
  await mkdir(join(box, '.minimap'), { recursive: true })
  const text = sandboxMarkerText({ id: 'abc234', createdAt: 1, profile: 'profil', firstCommit: 'a'.repeat(40) })
  await writeFile(join(box, '.minimap', 'sandbox.json'), text)
})
afterEach(() => rm(temp, { recursive: true, force: true, maxRetries: 3 }))

function setup() {
  const state = {
    claude: [] as ListedAgent[],
    unreadable: 0,
    claudeFails: false,
    claudeMissing: false,
    claudeChosen: false,
    gemini: { ok: true, value: [] } as Awaited<ReturnType<RunningWork['agentProvider']['sessions']['listAgents']>>,
    startedHere: false,
    direct: [] as string[],
    programs: 0,
    native: 0,
    windows: [] as string[],
    occupied: false,
    locked: false
  }
  const calls: string[] = []
  const running = {
    terminals: {
      isDirectTerminal: () => false,
      startedHere: () => state.startedHere,
      isStartingAt: () => false,
      hasShellsIn: () => false,
      directTerminalsIn: () => state.direct,
      programsIn: async () => state.programs,
      closeShellsIn: vi.fn(async () => true),
      closeTerminal: vi.fn(async (_id: string) => undefined),
      // `stopRunning` geht über den einen Weg der Terminals.
      stopSession: async (id: string) => {
        calls.push(`stop ${id}`)
        state.claude = []
        return { ok: true, stopped: true }
      }
    },
    stop: {},
    nativeSessions: {
      inFolders: {
        isOpen: () => false,
        runningIn: () => state.native,
        closeIdle: async () => void calls.push('chats zu'),
        end: vi.fn(async () => true),
        moveDrafts: async (_inside: unknown, moved: (folder: string) => string | undefined) => {
          calls.push(`umzug ${moved(box)}`)
          return { value: true }
        },
        forget: (inside: (folder: string) => boolean, { keepDrafts = false } = {}) => {
          calls.push(`${keepDrafts ? 'rest' : 'forget'} ${inside(box)} ${inside(`${box}5`)}`)
          return { value: true }
        }
      }
    },
    costBook: {
      forget: (inside: (folder: string) => boolean) => void calls.push(`kosten ${inside(box)} ${inside(`${box}5`)}`)
    },
    registry: { environmentPages: () => state.windows.map((path) => ({ environment: { path } })) },
    agentProvider: {
      sessions: {
        listAgents: async ({ onUnreadable }: { onUnreadable?: (count: number) => void } = {}) => {
          if (state.unreadable) onUnreadable?.(state.unreadable)
          return state.claudeFails ? FAILED : { ok: true, value: state.claude }
        }
      }
    },
    providers: {
      agents: () => [{ id: 'gemini', sessions: { listAgents: async () => state.gemini } }, { id: 'codex' }]
    },
    previousWriter: async () => state.occupied,
    locks: { busy: () => state.locked },
    claudeChosen: () => state.claudeChosen
  }
  const terminals = running.terminals
  Object.assign(running.stop, { terminals })
  const log = { error: vi.fn(), info: vi.fn(), warn: vi.fn(), debug: vi.fn() }
  const appFiles = { file: (...parts: string[]) => absolutePath(join(temp, 'userData', ...parts)) }
  const data = createAppData(appFiles.file, log)
  const { environments: recents } = jsonRecents(data)
  const { deletion, keeping, workOf, closeIdle } = sandboxEndings(
    {
      platform: {
        id: process.platform as 'win32' | 'darwin' | 'linux',
        claudeMissing: async () => state.claudeMissing
      },
      files: environmentFiles,
      sandbox: {
        folders: sandboxFolders(),
        git: fakeSandboxGit(),
        data: (file, logger, paths) => jsonFolderData(data, file, logger, paths)
      }
    },
    {
      appFiles,
      log,
      recents,
      dialog: { chooseFolder: async () => null },
      running: () => running
    } as unknown as Parameters<typeof sandboxEndings>[1],
    {
      place: { root: absolutePath(join(temp, 'userData', 'Sandboxes')), profile: 'profil' },
      markerOf: async () => ({
        version: 1,
        id: 'abc234',
        createdAt: 1,
        profile: 'profil',
        firstCommit: 'a'.repeat(40)
      }),
      changesOf: async () => changed(0)
    }
  )
  return { running, state, calls, log, data, recents, keeping, workOf, closeIdle, ...deletion }
}
type State = ReturnType<typeof setup>['state']

const FAILED = { ok: false, failure: { kind: 'cli-failed', message: '' } } as const

describe('fremd oder eigen', () => {
  it.each<[string, (state: State) => void]>([
    ['eine Session im Hintergrund, die diese App nicht gestartet hat', (state) => (state.claude = [agent(box)])],
    ['ein Eintrag in der Liste, der sich nicht lesen lässt', (state) => (state.unreadable = 1)],
    ['die Liste von Claude Code, die scheitert, obwohl es da ist', (state) => (state.claudeFails = true)],
    ['die Liste eines weiteren Anbieters, die scheitert', (state) => (state.gemini = FAILED)],
    ['eine Session eines weiteren Anbieters', (state) => (state.gemini = { ok: true, value: [agent(box)] })],
    ['ein Prozess aus einem früheren Lauf', (state) => (state.occupied = true)],
    ['der Autopilot einer anderen Instanz', (state) => (state.locked = true)]
  ])('hält auf: %s', async (_name, change) => {
    const target = setup()
    change(target.state)
    expect(await target.use(box, never())).toEqual({ use: 'foreign' })
    expect(await target.remove(box, never())).toEqual({ reason: 'foreign-writer' })
    expect(target.calls).toEqual([])
    expect(await readdir(box)).toEqual(['.minimap'])
  })

  it('löscht, wenn Claude Code sicher fehlt: Dann hat es dort keine Session', async () => {
    const target = setup()
    target.state.claudeFails = true
    target.state.claudeMissing = true
    expect(await target.use(box, never())).toEqual({ use: 'free' })
    expect(await target.remove(box, never())).toEqual({ deleted: true, remainder: false })
  })

  it('hält auf, wenn ein gewähltes Claude Code nicht antwortet, auch wenn an den üblichen Orten keines liegt', async () => {
    const target = setup()
    Object.assign(target.state, { claudeFails: true, claudeMissing: true, claudeChosen: true })
    expect(await target.remove(box, never())).toEqual({ reason: 'foreign-writer' })
  })

  it('lässt ein fehlendes Claude Code nicht für die Liste eines anderen Anbieters gelten', async () => {
    const target = setup()
    Object.assign(target.state, { claudeFails: true, claudeMissing: true, gemini: FAILED })
    expect(await target.remove(box, never())).toEqual({ reason: 'foreign-writer' })
  })

  it('beendet eine in diesem Lauf gestartete Session über den einen Weg und löscht dann samt Register', async () => {
    const target = setup()
    target.state.claude = [agent(box)]
    target.state.startedHere = true
    expect(await target.use(box, never())).toEqual({ use: 'own' })
    expect(await target.remove(box, never())).toEqual({ deleted: true, remainder: false })
    expect(target.calls).toEqual([`stop ${sid('s1')}`, 'kosten true false', 'forget true false'])
    expect(target.log.error).not.toHaveBeenCalled()
  })

  it('bleibt mit busy, solange ein eigenes Fenster offen ist, auch wenn dessen Autopilot die Sperre hält', async () => {
    const target = setup()
    target.state.windows = [box]
    target.state.locked = true
    expect(await target.use(box, never())).toEqual({ use: 'own' })
    expect(await target.remove(box, never())).toEqual({ reason: 'busy' })
  })
})

it('lässt die Daten der Anbieter unverändert, auch wo sie die Sandbox nennen', async () => {
  const home = join(temp, 'home')
  vi.stubEnv('HOME', home)
  vi.stubEnv('USERPROFILE', home)
  vi.stubEnv('CLAUDE_CONFIG_DIR', join(home, '.claude'))
  vi.stubEnv('CODEX_HOME', join(home, '.codex'))
  const encoded = box.replaceAll(/[^A-Za-z0-9]/g, '-')
  await mkdir(join(home, '.claude', 'projects', encoded), { recursive: true })
  await mkdir(join(home, '.codex', 'sessions'), { recursive: true })
  await writeFile(join(home, '.claude', 'projects', encoded, 'a.jsonl'), JSON.stringify({ cwd: box }))
  await writeFile(join(home, '.claude.json'), JSON.stringify({ projects: { [box]: { hasTrustDialogAccepted: true } } }))
  await writeFile(join(home, '.codex', 'config.toml'), `[projects.'${box}']\ntrust_level = "trusted"\n`)
  await writeFile(join(home, '.codex', 'sessions', 'b.jsonl'), JSON.stringify({ cwd: box }))
  const before = await snapshot(home)
  expect(await setup().remove(box, never())).toEqual({ deleted: true, remainder: false })
  vi.unstubAllEnvs()
  expect(await snapshot(home)).toEqual(before)
  expect(await readFile(join(home, '.claude.json'), 'utf8')).toContain('hasTrustDialogAccepted')
})

it('nimmt nach dem Behalten den neuen Ordner ohne Kennzeichen in die Liste und vergisst den alten Pfad', async () => {
  const target = setup()
  const place = absolutePath(join(temp, 'projekte'))
  await mkdir(place)
  target.recents.remember(box, 1, { createdAt: 1 })
  target.recents.remember(place, 2)
  target.data.update(APP_FILES.recentItems, () => ({ [box]: [{ kind: 'file', id: 'a.md', openedAt: 1 }] }))
  const result = await target.keeping.move(box, place, { signal: never() })
  const kept = join(place, 'sandbox-abc234')
  expect(result).toEqual({ kept: true, path: kept, gaps: [] })
  expect(target.recents.list()).toEqual({
    value: [
      { path: kept, openedAt: expect.any(Number), sandbox: undefined },
      { path: place, openedAt: 2, sandbox: undefined }
    ]
  })
  expect(await readFile(join(temp, 'userData', 'environments.json'), 'utf8')).not.toContain('createdAt')
  expect(contentIn(target.data, APP_FILES.recentItems)).toEqual({})
  expect(target.calls).toEqual(['kosten true false', `umzug ${kept}`, 'rest true false'])
})

describe('ungespeicherter Text beim Behalten (ADR 0048, Entscheidung 13)', () => {
  const draft = (text: string) => ({ path: 'notiz.md', expected: null, draft: { text, baseHash: null } })
  async function withDrafts() {
    const target = setup()
    const place = absolutePath(join(temp, 'projekte'))
    await mkdir(place)
    await mkdir(join(`${box}.worktrees`, 'ast'), { recursive: true })
    writeMarkdownDraft(target.data, box, draft('Gedanke'))
    writeMarkdownDraft(target.data, absolutePath(join(`${box}.worktrees`, 'ast')), draft('Im Ast'))
    const textAt = (folder: string) => readMarkdownDraft(target.data, absolutePath(folder), 'notiz.md')
    return { ...target, place, textAt }
  }

  it('steht danach im neuen Ordner und in seinem Worktree', async () => {
    const { keeping, place, textAt } = await withDrafts()
    expect(await keeping.move(box, place, { signal: never() })).toMatchObject({ kept: true, gaps: [] })
    const kept = join(place, 'sandbox-abc234')
    expect(textAt(kept)).toMatchObject({ draft: { text: 'Gedanke' } })
    expect(textAt(join(`${kept}.worktrees`, 'ast'))).toMatchObject({ draft: { text: 'Im Ast' } })
    expect(textAt(box)).toEqual({ draft: null })
  })

  it('bleibt nach einem Abbruch, wo er ist, und geht nach „Löschen“', async () => {
    const { keeping, place, textAt, remove } = await withDrafts()
    expect(await keeping.move(box, place, { signal: AbortSignal.abort() })).toEqual({ reason: 'aborted' })
    expect(textAt(box)).toMatchObject({ draft: { text: 'Gedanke' } })
    expect(await remove(box, never())).toMatchObject({ deleted: true })
    expect(textAt(box)).toEqual({ draft: null })
  })
})

it('behält nicht, solange ein eigenes Fenster offen ist oder jemand Fremdes dort arbeitet', async () => {
  const target = setup()
  const place = absolutePath(join(temp, 'projekte'))
  await mkdir(place)
  target.state.windows = [box]
  expect(await target.keeping.move(box, place, { signal: never() })).toEqual({ reason: 'running' })
  Object.assign(target.state, { windows: [], claude: [agent(box)] })
  const ending = { signal: never(), endOwn: true }
  expect(await target.keeping.move(box, place, ending)).toEqual({ reason: 'foreign-writer' })
  target.state.startedHere = true
  expect(await target.keeping.move(box, place, ending)).toMatchObject({ kept: true, gaps: [] })
  const moved = `umzug ${join(place, 'sandbox-abc234')}`
  expect(target.calls).toEqual([`stop ${sid('s1')}`, 'kosten true false', moved, 'rest true false'])
})

it('zählt fürs Beenden gelistete, direkte und native Sessions einmal und Shells mit Programm (sandbox-projekt/09)', async () => {
  const target = setup()
  target.state.windows = [box]
  expect(await target.workOf(box, never())).toEqual({ sessions: 0, terminals: 0 })
  const listed = agent(box)
  Object.assign(target.state, { claude: [listed], startedHere: true, direct: [listed.sessionId, sid('s2')] })
  Object.assign(target.state, { native: 1, programs: 2 })
  expect(await target.workOf(box, never())).toEqual({ sessions: 3, terminals: 2 })
  await target.closeIdle(box)
  expect(target.calls).toEqual(['chats zu'])
})

it('lässt nach Widerruf beim Schließen der Shells alle weiteren Sandbox-Sessions laufen', async () => {
  const { running, state, keeping, calls } = setup()
  const place = absolutePath(join(temp, 'projekte'))
  await mkdir(place)
  Object.assign(state, { claude: [agent(box)], startedHere: true, direct: [sid('s2')] })
  let current = true
  running.terminals.closeShellsIn.mockImplementationOnce(async () => {
    current = false
    return true
  })
  const ending = { signal: never(), endOwn: true, valid: () => current }
  const result = await keeping.move(box, place, ending)
  expect(running.terminals.closeShellsIn).toHaveBeenCalledOnce()
  expect(running.nativeSessions.inFolders.end).not.toHaveBeenCalled()
  expect(running.terminals.closeTerminal).not.toHaveBeenCalled()
  expect(calls).toEqual([])
  expect(result).toHaveProperty('reason')
})

it('protokolliert jeden abgelehnten Stopp nur mit der Art der Arbeit, auch bei parallelen Fehlern', async () => {
  const { running, state, keeping, log } = setup()
  const place = absolutePath(join(temp, 'projekte'))
  await mkdir(place)
  Object.assign(state, { claude: [agent(box)], startedHere: true, direct: [sid('s2')] })
  const unsafe = new Error(`${box}: privater Inhalt`)
  running.terminals.closeShellsIn.mockRejectedValueOnce(unsafe)
  running.nativeSessions.inFolders.end.mockRejectedValueOnce({ path: box })
  vi.spyOn(running.terminals, 'stopSession').mockRejectedValueOnce(unsafe.message).mockRejectedValueOnce(unsafe)
  expect(await keeping.move(box, place, { signal: never(), endOwn: true })).toEqual({ reason: 'busy' })
  expect(log.error).toHaveBeenCalledTimes(4)
  expect(log.error.mock.calls).toEqual(
    expect.arrayContaining([
      ['sandbox.stop', 'shells'],
      ['sandbox.stop', 'native'],
      ['sandbox.stop', 'direct'],
      ['sandbox.stop', 'background']
    ])
  )
})

it('protokolliert einen regulär verneinten Stopp nicht als Ausnahme', async () => {
  const { running, state, keeping, log } = setup()
  const place = absolutePath(join(temp, 'projekte'))
  await mkdir(place)
  Object.assign(state, { claude: [agent(box)], startedHere: true })
  running.terminals.closeShellsIn.mockResolvedValueOnce(false)
  expect(await keeping.move(box, place, { signal: never(), endOwn: true })).toEqual({ reason: 'busy' })
  expect(log.error).not.toHaveBeenCalled()
})

it('meldet Ablehnungen auch wenn ein paralleler Stopp nicht antwortet', async () => {
  const { running, state, keeping, log } = setup()
  const place = absolutePath(join(temp, 'projekte'))
  await mkdir(place)
  Object.assign(state, { claude: [agent(box)], startedHere: true })
  running.nativeSessions.inFolders.end.mockReturnValueOnce(new Promise<boolean>(() => {}))
  running.terminals.closeShellsIn.mockRejectedValueOnce(new Error(box))
  vi.spyOn(running.terminals, 'stopSession').mockRejectedValueOnce(new Error(box))
  const controller = new AbortController()
  const moving = keeping.move(box, place, { signal: controller.signal, endOwn: true })
  try {
    await vi.waitFor(() => expect(log.error).toHaveBeenCalledTimes(2), { timeout: 3000 })
    expect(log.error.mock.calls).toEqual([
      ['sandbox.stop', 'shells'],
      ['sandbox.stop', 'background']
    ])
  } finally {
    controller.abort()
    await moving
  }
})

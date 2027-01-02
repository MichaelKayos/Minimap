/**
 * Ein Dienst, den sich Aufrufer teilen, und Minimaps Datenordner (agenten-zugriff/54, 65): Fenster und Agenten fragen
 * nacheinander denselben Auflöser über dem echten Board, in beiden Reihenfolgen. Keiner bekommt die Sicht des anderen.
 */
import { pathPlatform } from '@src/main/adapters/platform'
import { mkdir, writeFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createSerially } from '@src/shared/util/serially'
import { composeEnvironmentServices } from '@src/main/app/environment-service-parts'
import type { TextSearch } from '@src/main/ports/text-search'
import type { ServiceCaller } from '@src/main/ports/environment-services'
import { workflowState } from '@src/main/workflow'
import { entryPath } from '@src/shared/brands'
import { boardParts, mapParts, noWorkflowRuns } from '@tests/fakes/agent-board'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { fakeGit } from '@tests/fakes/git'
import { kitParts } from '@tests/fakes/project-kit'
import { importParts } from '@tests/fakes/requirements-import'
import {
  DATA_NAME,
  dataFolderWorld,
  linkTo,
  SECRET_NAME,
  SECRET_TEXT,
  type DataFolderWorld
} from '@tests/files/data-folder-world'

const ticket = (title: string) => `# ${title}\n\n**Type:** task\n\n**Status:** ready-for-agent\n`
const OPEN = '.scratch/offen/issues/01-a.md'
const HIDDEN = `.scratch/offen/issues/02-${SECRET_NAME}.md`

let world: DataFolderWorld
beforeEach(async () => {
  world = await dataFolderWorld('above', { [`tickets/02-${SECRET_NAME}.md`]: ticket(`02: ${SECRET_TEXT}`) })
  await mkdir(join(world.environment, '.scratch/offen/issues'), { recursive: true })
  await writeFile(join(world.environment, OPEN), ticket('01: A'))
  await linkTo(join(world.data, 'tickets', `02-${SECRET_NAME}.md`), join(world.environment, HIDDEN))
})
afterEach(() => world.dispose())

const kinds = ['external', 'minimap-agent', 'plugin'] as const
const orders = kinds.flatMap((kind) => [
  { kind, first: 'owner' as const },
  { kind, first: kind }
])

/** Das Board dieser Welt, mit den Pfaden dieses Systems. */
const boardHere = () => ({ ...boardParts(world.files), pathPlatform })

const explorer = (files: DataFolderWorld['files']) => ({
  files,
  textSearch,
  watcher: fakeFileWatcher(),
  log: { error: () => {} }
})

/** Der echte Auflöser über dem echten Board dieser Welt. */
const resolver = () =>
  composeEnvironmentServices(
    {
      board: boardHere(),
      explorer: explorer(world.files),
      projectKit: kitParts(world.files),
      projectMap: mapParts(boardHere()),
      reviewReading: { ...boardHere(), reviewSources: () => undefined },
      requirementsImport: importParts(world.files),
      assistant: () => undefined,
      projectWrites: createSerially(),
      contributedWorkflows: () => [],
      workflowRuns: noWorkflowRuns
    },
    {
      openEnvironments: () => [world.environment],
      extensionOn: () => true,
      pathPlatform,
      log: { error: () => {} }
    }
  )
const callerOf = (one: (typeof kinds)[number] | 'owner'): ServiceCaller =>
  one === 'plugin' ? { kind: one, id: 'uhr' } : { kind: one }

it.each(orders)(
  '$kind folgt einem Ordner und einer Datei neben dem Besitzer, zuerst $first',
  async ({ kind, first }) => {
    const { environment } = world
    const services = resolver()
    const ending = new AbortController()
    const heard = { listings: new Map<string, string>(), files: new Map<string, string>() }
    for (const one of [first, first === 'owner' ? kind : ('owner' as const)]) {
      const service = services.until(ending.signal, 'fileWatching', { caller: callerOf(one), environment })
      if ('reason' in service) throw new Error(service.reason)
      const keep = (into: Map<string, string>) => (value: unknown) => void into.set(one, JSON.stringify(value))
      service.folder(entryPath('.scratch/offen/issues'), keep(heard.listings))
      service.file(entryPath(HIDDEN), keep(heard.files))
    }
    await vi.waitFor(() => expect([heard.listings.size, heard.files.size]).toEqual([2, 2]), { timeout: 10_000 })
    expect(heard.listings.get('owner')).toContain(SECRET_NAME)
    expect(heard.listings.get(kind)).toContain('01-a.md')
    expect(heard.listings.get(kind)).not.toContain(SECRET_NAME)
    expect(heard.files.get(kind)).not.toContain(SECRET_TEXT)
    ending.abort()
    services.dispose()
  }
)

it.each(orders)('owner und $kind nacheinander, zuerst $first', async ({ kind, first }) => {
  const { environment } = world
  const services = resolver()
  const read = async (one: typeof kind | 'owner') => {
    const answer = await services.use('board', { caller: callerOf(one), environment }, (board) =>
      board.read(environment)
    )
    if ('reason' in answer) throw new Error(answer.reason)
    return answer.snapshot
  }
  const second = first === 'owner' ? kind : ('owner' as const)
  // Dreimal: Auch was der Erste nach dem Zweiten liest, ist seine eigene Sicht.
  for (const one of [first, second, first] as const) {
    const snapshot = await read(one)
    const paths = snapshot.tickets.map(({ path }) => String(path))
    if (one === 'owner') expect(paths).toEqual([OPEN, HIDDEN])
    else {
      expect(paths).toEqual([OPEN])
      expect(JSON.stringify(snapshot)).not.toMatch(new RegExp(`${SECRET_NAME}|${SECRET_TEXT}|${DATA_NAME}`))
    }
  }
})

it.each(orders)('Bilder: owner und $kind nacheinander, zuerst $first (workflow-board/74)', async ({ kind, first }) => {
  const { environment, data } = world
  const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4])
  await writeFile(join(data, 'tickets', `${SECRET_NAME}.png`), png)
  await linkTo(join(data, 'tickets'), join(environment, '.scratch/offen/issues/assets'))
  const services = resolver()
  const read = (one: typeof kind | 'owner', src: string) =>
    services.use('images', { caller: callerOf(one), environment }, (images) => images.read(OPEN, src))
  const second = first === 'owner' ? kind : ('owner' as const)
  for (const one of [first, second, first] as const) {
    const there = await read(one, `assets/${SECRET_NAME}.png`)
    if (one === 'owner') expect(there).toMatchObject({ kind: 'image', data: png })
    else {
      // Derselbe Grund, ob es dort etwas gibt oder nicht, auf beiden Wegen dorthin.
      expect(there).toEqual({ kind: 'refused' })
      expect(await read(one, 'assets/fehlt.png')).toEqual({ kind: 'refused' })
      const direct = `../../../${relative(environment, data).split(sep).join('/')}/tickets`
      expect(await read(one, `${direct}/${SECRET_NAME}.png`)).toEqual({ kind: 'refused' })
      expect(await read(one, `${direct}/fehlt.png`)).toEqual({ kind: 'refused' })
    }
  }
})

it.each(orders)(
  'Schnelle Abnahme: owner und $kind nacheinander, zuerst $first (workflow-board/75)',
  async ({ kind, first }) => {
    const { environment, files } = world
    const verify = (title: string) => `---\nstage: verify\n---\n${ticket(title)}`
    await writeFile(join(environment, OPEN), verify('01: A'))
    await writeFile(join(world.data, 'tickets', `02-${SECRET_NAME}.md`), verify(`02: ${SECRET_TEXT}`))
    const services = resolver()
    const named = (one: typeof kind | 'owner') => {
      const caller: object = { ...callerOf(one), agentId: 'a', client: 'a' }
      return caller as ServiceCaller
    }
    const quick = (one: typeof kind | 'owner') => ({
      accept: async (path: string) => {
        const read = await files.readText(environment, entryPath(path))
        if ('reason' in read) throw new Error(read.reason)
        return services.use('quickAcceptance', { caller: named(one), environment }, (service) =>
          service.accept(entryPath(path), read.version, async () => true)
        )
      },
      undo: (token: string) =>
        services.use('quickAcceptance', { caller: named(one), environment }, (service) => service.undo(token))
    })
    const second = first === 'owner' ? kind : ('owner' as const)
    for (const one of [first, second, first] as const) {
      const stranger = one === 'owner' ? kind : ('owner' as const)
      const open = await quick(one).accept(OPEN)
      if ('reason' in open) throw new Error(open.reason)
      // Wer das Token kennt, darf zurücknehmen, gleich wer abnahm (workflow-board/82).
      expect(await quick(stranger).undo(open.token)).toMatchObject({ ticket: { path: OPEN } })
      const hidden = await quick(one).accept(HIDDEN)
      if (one !== 'owner') {
        expect(hidden).toEqual({ reason: 'confirm' })
        continue
      }
      if ('reason' in hidden) throw new Error(hidden.reason)
      // Wer das Token des Besitzers kennt, erfährt nichts über das Ticket im Datenordner.
      expect(await quick(stranger).undo(hidden.token)).toEqual({ reason: 'expired' })
      expect(await quick(one).undo(hidden.token)).toMatchObject({ ticket: { path: HIDDEN } })
    }
  }
)

it.each(kinds)('Karte und Konfiguration nennen %s keinen Worktree und keinen Ort im Datenordner (71)', async (kind) => {
  const { environment, data, sandboxes, files } = world
  const [hidden, sandbox] = [join(data, 'worktrees', SECRET_NAME), join(sandboxes, 'eins-worktrees', 'w')]
  await mkdir(hidden, { recursive: true })
  await mkdir(sandbox, { recursive: true })
  const view = (path: string) => ({ path, owner: { kind: 'none' }, branch: null, base: null, state: null, since: 0 })
  const git = fakeGit({})
  const parts = boardHere()
  const sources = mapParts(parts).sources()
  const views = [view(hidden), view(sandbox)]
  const worktrees = { ...git.worktrees, viewsOf: () => views }
  const services = composeEnvironmentServices(
    {
      board: parts,
      explorer: explorer(files),
      projectKit: kitParts(files),
      projectMap: { ...mapParts(parts), sources: () => ({ ...sources, git: { ...git, worktrees } }) as never },
      reviewReading: { ...parts, reviewSources: () => undefined },
      requirementsImport: importParts(files),
      assistant: () => undefined,
      projectWrites: createSerially(),
      contributedWorkflows: () => [],
      workflowRuns: noWorkflowRuns
    },
    { openEnvironments: () => [environment], extensionOn: () => true, pathPlatform, log: { error: () => {} } }
  )
  const { config } = await workflowState(parts, environment)
  const first = async (one: typeof kind | 'owner') => {
    const caller = callerOf(one)
    const map = await services.use('projectMap', { caller, environment }, (maps) => maps.map(30).snapshot())
    const seen = await services.use('boardFeed', { caller, environment }, (feeds) => feeds.config().snapshot())
    if ('reason' in map || 'reason' in seen) throw new Error('kein Stand')
    const paths = map.value.nodes.flatMap((node) => (node.stage === 'worktree' ? [node.path] : []))
    return { paths, location: seen.value.config.worktreeLocation, text: JSON.stringify([map, seen]) }
  }
  parts.boardConfig.save(environment, { ...config, worktreeLocation: join(data, 'worktrees') })
  expect(await first('owner')).toMatchObject({ paths: [sandbox, hidden], location: join(data, 'worktrees') })
  const other = await first(kind)
  expect(other).toMatchObject({ paths: [sandbox], location: '' })
  expect(other.text).not.toContain(SECRET_NAME)
  parts.boardConfig.save(environment, { ...config, worktreeLocation: '../baeume' })
  expect((await first(kind)).location).toBe('../baeume')
  services.dispose()
})

/** Auch der Treffer, den die Suche außerhalb des Datei-Ports fand, muss durch die Sperre. */
const textSearch: TextSearch = {
  async search(_, found) {
    const row = (path: string, text: string) => ({ path, text, line: 1, column: 1, ranges: [{ start: 0, end: 1 }] })
    found([row(OPEN, '# 01: A'), row(HIDDEN, '# 02: ' + SECRET_TEXT)])
    return { complete: true }
  }
}

it.each(orders)(
  'Dateiliste, Textsuche und Markdown-Index für $kind und Besitzer, zuerst $first',
  async ({ kind, first }) => {
    const services = resolver()
    const ending = new AbortController()
    try {
      for (const one of [first, first === 'owner' ? kind : ('owner' as const), first]) {
        const target = { caller: callerOf(one), environment: world.environment }
        const files = services.until(ending.signal, 'fileSearch', target)
        const texts = services.until(ending.signal, 'textSearch', target)
        const index = services.until(ending.signal, 'markdownIndex', target)
        if ('reason' in files || 'reason' in texts || 'reason' in index) throw new Error('Die Suche fehlt.')
        const paths: string[] = []
        const matches: string[] = []
        const done = new Set<string>()
        files.start({}, 1, (chunk) => {
          paths.push(...chunk.files)
          if (chunk.done) done.add('files')
        })
        texts.start({}, { searchId: 2, query: '# 0' }, (chunk) => {
          matches.push(...chunk.matches.map((match) => JSON.stringify(match)))
          if (chunk.done) done.add('texts')
        })
        const suggestions = await index.suggestions()
        await vi.waitFor(() => expect(done.size).toBe(2), { timeout: 10000 })
        for (const result of [paths, matches, suggestions]) {
          const content = JSON.stringify(result)
          expect(content).toContain(OPEN)
          if (one === 'owner') expect(content).toContain(SECRET_NAME)
          else expect(content).not.toMatch(new RegExp(`${SECRET_NAME}|${SECRET_TEXT}|${DATA_NAME}`))
        }
      }
    } finally {
      ending.abort()
      services.dispose()
    }
  }
)

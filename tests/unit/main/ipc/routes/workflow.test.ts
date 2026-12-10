import type { WebContents } from 'electron'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { workflow } from '../../../../../src/shared/contract/workflow'
import { defaultConfig } from '../../../../../src/shared/workflow/config'
import type { WorkflowConfigState } from '../../../../../src/shared/workflow/model'
import type { AppRouter } from '../../../../../src/main/ipc/sender'
import { followWorkflow, routeWorkflow, type WorkflowParts } from '../../../../../src/main/ipc/routes/workflow'
import type { AppData } from '../../../../../src/main/ports/app-data'
import type { Page } from '../../../../../src/main/ports/page'
import { memoryFiles } from '../../../../fakes/memory-files'

/** Lesen und Schreiben sind ersetzt: Der Datei-Port wird nur weitergereicht. */
const files = memoryFiles({})

type FakeContents = { name: string; destroyed: boolean; isDestroyed: () => boolean; send: ReturnType<typeof vi.fn> }
type FakeWindow = { environment: { path: string }; contents: FakeContents }

const state = vi.hoisted(() => ({
  windows: [] as FakeWindow[],
  write: undefined as unknown,
  lists: { repo: [] as unknown[], local: [] as unknown[], invalid: [] as unknown[] },
  states: [] as unknown[],
  templatesListener: undefined as undefined | ((environmentPath: string, contents: unknown) => void),
  localFolder: undefined as string | undefined,
  configListener: undefined as undefined | ((environmentPath: string, contents: unknown) => void),
  /** Wie oft die Zuhörer freigegeben wurden. */
  released: 0
}))

const mocks = vi.hoisted(() => ({
  workflowConfigState: vi.fn(),
  writeRepoConfig: vi.fn(),
  readTemplateLists: vi.fn(),
  writeTemplate: vi.fn(),
  deleteTemplate: vi.fn(),
  seedBuiltinTemplates: vi.fn(),
  showWorkflow: vi.fn(),
  log: { error: vi.fn(), info: vi.fn() }
}))

vi.mock('../../../../../src/main/explorer/entries', () => ({ resolveEntry: vi.fn() }))
vi.mock('../../../../../src/main/workflow/config-store', () => ({
  saveWorkflowConfig: vi.fn(),
  storedWorkflowEntry: vi.fn(),
  workflowDefaults: vi.fn()
}))
vi.mock('../../../../../src/main/workflow/images', () => ({ readTicketImage: vi.fn() }))
vi.mock('../../../../../src/main/workflow/read', () => ({ resolveRoot: vi.fn() }))
vi.mock('../../../../../src/shared/workflow/pending-links', () => ({
  forgetLink: vi.fn(),
  pendingLinks: vi.fn(),
  rememberLink: vi.fn()
}))
vi.mock('../../../../../src/main/workflow/write-queue', () => ({ checkReference: vi.fn() }))
vi.mock('../../../../../src/main/workflow/write-feature', () => ({ createFeature: vi.fn() }))
vi.mock('../../../../../src/main/workflow/write-spec', () => ({ assignEpic: vi.fn(), editFeature: vi.fn() }))
vi.mock('../../../../../src/main/workflow/write-sunset', () => ({ setFeatureSunset: vi.fn() }))
vi.mock('../../../../../src/main/workflow/write-ticket', () => ({ createTicket: vi.fn(), updateTicket: vi.fn() }))
vi.mock('../../../../../src/main/workflow/repo-config', () => ({
  workflowConfigState: mocks.workflowConfigState,
  writeRepoConfig: mocks.writeRepoConfig
}))
vi.mock('../../../../../src/main/workflow/templates', () => ({
  readTemplateLists: mocks.readTemplateLists,
  writeTemplate: mocks.writeTemplate,
  deleteTemplate: mocks.deleteTemplate,
  seedBuiltinTemplates: mocks.seedBuiltinTemplates,
  planBuiltinTemplates: vi.fn()
}))
vi.mock('../../../../../src/main/workflow/watch', () => ({
  onRepoConfigChange: (listener: (environmentPath: string, contents: unknown) => void) => {
    state.configListener = listener
    return { dispose: () => void state.released++ }
  },
  onTemplatesChange: (folder: string, listener: (environmentPath: string, contents: unknown) => void) => {
    state.localFolder = folder
    state.templatesListener = listener
    return { dispose: () => void state.released++ }
  },
  refreshWorkflow: vi.fn(),
  showWorkflow: mocks.showWorkflow
}))

type Handler = (input: unknown, sender: unknown) => unknown
const handlers = new Map<string, Handler>()

function contentsOf(name: string): FakeContents {
  const contents: FakeContents = { name, destroyed: false, isDestroyed: () => contents.destroyed, send: vi.fn() }
  return contents
}
const windowOf = (path: string, contents: FakeContents): FakeWindow => ({ environment: { path }, contents })

const ost = contentsOf('ost-1')
const ost2 = contentsOf('ost-2')
const west = contentsOf('west')

/** Ruft eine Anfrage so auf, als käme sie aus einem Fenster der Umgebung `folder`. */
const call = (
  entry: { channel: string },
  input: unknown,
  folder = '/ost'
): Promise<{ kind?: string; state?: unknown }> =>
  Promise.resolve(handlers.get(entry.channel)!(input, { environment: folder } as unknown as WebContents)) as Promise<{
    kind?: string
    state?: unknown
  }>

const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}

/** Ein vollständiger Stand: Was die Route meldet, prüft `publish` im Entwicklungs-Build gegen den Vertrag. */
const config = (source: 'repo' | 'local', extra: Partial<WorkflowConfigState> = {}): WorkflowConfigState => ({
  config: defaultConfig(titles, 'p', 'f', 'b'),
  source,
  ...(source === 'repo' ? { hash: 'h1' } : {}),
  ...extra
})

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 5))
const sentTo = (contents: FakeContents, entry: { channel: string }): unknown[] =>
  contents.send.mock.calls.filter(([channel]) => channel === entry.channel).map(([, value]) => value)

let following: { dispose(): void }

beforeEach(() => {
  vi.clearAllMocks()
  handlers.clear()
  for (const one of [ost, ost2, west]) {
    one.destroyed = false
    one.send.mockClear()
  }
  state.windows = [windowOf('/ost', ost), windowOf('/ost', ost2), windowOf('/west', west)]
  state.templatesListener = undefined
  state.configListener = undefined
  state.released = 0
  mocks.readTemplateLists.mockImplementation((_files: unknown, path: string) =>
    Promise.resolve({ repo: [], local: [], invalid: [], path })
  )
  const register = (entry: { channel: string }, handler: Handler): { dispose(): void } => {
    handlers.set(entry.channel, handler)
    return { dispose() {} }
  }
  const parts = {
    files,
    appData: {} as AppData,
    appFiles: { file: (name: string) => `/profil/${name}` },
    registry: {
      // Das Fenster, das fragt, trägt den Ordner im Feld `environment`; `workflow.show` sieht keine Umgebung.
      environmentOf: (sender: { environment?: string }) =>
        sender.environment ? { path: sender.environment, name: '' } : null,
      environmentPages: () =>
        state.windows.map(({ environment, contents }) => ({ environment, page: contents as unknown as Page }))
    },
    backlog: { backlogCollapsed: vi.fn(), setBacklogCollapsed: vi.fn() },
    preferences: { boardPreferences: vi.fn(), setBoardPreferences: vi.fn() },
    log: mocks.log
  } as unknown as WorkflowParts
  routeWorkflow({ handle: register, on: register } as unknown as AppRouter, parts)
  // Die Zuhörer entstehen im Zusammenbau, nicht in den Routen (technik/165).
  following = followWorkflow(parts)
})

describe('workflow.storeConfigInRepo („Im Repository speichern“)', () => {
  it('lässt eine vorhandene Datei in Ruhe und meldet sie als „exists“, ohne zu schreiben oder zu melden', async () => {
    const before = config('repo')
    mocks.workflowConfigState.mockResolvedValue(before)
    expect(await call(workflow.storeConfigInRepo, undefined)).toEqual({ kind: 'exists', state: before })
    expect(mocks.writeRepoConfig).not.toHaveBeenCalled()
    expect(sentTo(ost, workflow.configChanged)).toEqual([])
    expect(mocks.showWorkflow).not.toHaveBeenCalled()
  })

  it('meldet „refused“ ohne Stand und sagt keinem Fenster etwas', async () => {
    mocks.workflowConfigState.mockResolvedValue(config('local'))
    mocks.writeRepoConfig.mockResolvedValue({ kind: 'refused' })
    expect(await call(workflow.storeConfigInRepo, undefined)).toEqual({ kind: 'refused' })
    expect(sentTo(ost, workflow.configChanged)).toEqual([])
  })

  it('meldet „failed“ mit der Meldung und sagt keinem Fenster etwas', async () => {
    mocks.workflowConfigState.mockResolvedValue(config('local'))
    mocks.writeRepoConfig.mockResolvedValue({ kind: 'failed', message: 'EACCES' })
    expect(await call(workflow.storeConfigInRepo, undefined)).toEqual({ kind: 'failed', message: 'EACCES' })
    expect(sentTo(ost, workflow.configChanged)).toEqual([])
  })

  it('legt die Datei an („saved“) und gibt den neuen Stand nur den Fenstern dieser Umgebung', async () => {
    const before = config('local')
    const after = config('repo')
    mocks.workflowConfigState.mockResolvedValueOnce(before).mockResolvedValue(after)
    mocks.writeRepoConfig.mockResolvedValue({ kind: 'saved', hash: 'h1' })
    expect(await call(workflow.storeConfigInRepo, undefined)).toEqual({ kind: 'saved', state: after })
    expect(mocks.writeRepoConfig).toHaveBeenCalledWith(files, '/ost', before.config, null, true, undefined)
    expect(sentTo(ost, workflow.configChanged)).toEqual([after])
    expect(sentTo(ost2, workflow.configChanged)).toEqual([after])
    expect(sentTo(west, workflow.configChanged)).toEqual([])
    expect(mocks.showWorkflow).toHaveBeenCalledTimes(2)
  })

  it('meldet „exists“ mit dem neuen Stand, wenn die Datei zwischendurch entstand, und sagt den Fenstern Bescheid', async () => {
    const after = config('repo')
    mocks.workflowConfigState.mockResolvedValueOnce(config('local')).mockResolvedValue(after)
    mocks.writeRepoConfig.mockResolvedValue({ kind: 'exists' })
    expect(await call(workflow.storeConfigInRepo, undefined)).toEqual({ kind: 'exists', state: after })
    expect(sentTo(ost, workflow.configChanged)).toEqual([after])
  })

  it('nimmt die Prompts nur mit in die Datei, solange es keine Datei-Vorlagen gibt', async () => {
    mocks.workflowConfigState.mockResolvedValue(config('local'))
    mocks.writeRepoConfig.mockResolvedValue({ kind: 'refused' })
    await call(workflow.storeConfigInRepo, undefined)
    expect(mocks.writeRepoConfig).toHaveBeenLastCalledWith(files, '/ost', expect.anything(), null, true, undefined)

    mocks.readTemplateLists.mockResolvedValue({ repo: [], local: [{ id: 'x' }], invalid: [] })
    await call(workflow.storeConfigInRepo, undefined)
    expect(mocks.writeRepoConfig).toHaveBeenLastCalledWith(files, '/ost', expect.anything(), null, false, undefined)
  })
})

describe('Vorlagenliste nach eigenem Schreiben', () => {
  it('speichern lokal: jedes Fenster liest seine Liste neu, auch das einer anderen Umgebung', async () => {
    mocks.writeTemplate.mockResolvedValue({ kind: 'saved', template: {} })
    await call(workflow.saveTemplate, { origin: 'local', id: 'a', template: {} })
    await vi.waitFor(() => expect(west.send).toHaveBeenCalled())
    expect(sentTo(west, workflow.templatesChanged)).toEqual([{ repo: [], local: [], invalid: [], path: '/west' }])
    expect(sentTo(ost, workflow.templatesChanged)).toHaveLength(1)
    expect(sentTo(ost2, workflow.templatesChanged)).toHaveLength(1)
    // Jedes Fenster liest mit dem Ordner seiner eigenen Umgebung und dem lokalen Ordner.
    expect(mocks.readTemplateLists).toHaveBeenCalledWith(files, '/west', expect.stringMatching(/templates$/))
  })

  it('speichern im Repository: nur die Fenster dieser Umgebung', async () => {
    mocks.writeTemplate.mockResolvedValue({ kind: 'saved', template: {} })
    await call(workflow.saveTemplate, { origin: 'repo', id: 'a', template: {} })
    await vi.waitFor(() => expect(ost.send).toHaveBeenCalled())
    await settle()
    expect(sentTo(ost, workflow.templatesChanged)).toHaveLength(1)
    expect(sentTo(ost2, workflow.templatesChanged)).toHaveLength(1)
    expect(sentTo(west, workflow.templatesChanged)).toEqual([])
  })

  it.each([{ kind: 'changed' }, { kind: 'exists' }, { kind: 'refused' }, { kind: 'failed', message: 'x' }])(
    'speichern mit Ergebnis %j: nichts wird gemeldet, das Ergebnis geht durch',
    async (result) => {
      mocks.writeTemplate.mockResolvedValue(result)
      expect(await call(workflow.saveTemplate, { origin: 'local', id: 'a', template: {} })).toEqual(result)
      await settle()
      expect(mocks.readTemplateLists).not.toHaveBeenCalled()
      expect(sentTo(ost, workflow.templatesChanged)).toEqual([])
    }
  )

  it('löschen: nur „deleted“ liest neu', async () => {
    mocks.deleteTemplate.mockResolvedValue({ kind: 'deleted' })
    await call(workflow.deleteTemplate, { origin: 'repo', id: 'a' })
    await vi.waitFor(() => expect(sentTo(ost, workflow.templatesChanged)).toHaveLength(1))

    vi.clearAllMocks()
    for (const result of [
      { kind: 'missing' },
      { kind: 'changed' },
      { kind: 'refused' },
      { kind: 'failed', message: 'x' }
    ]) {
      mocks.deleteTemplate.mockResolvedValue(result)
      expect(await call(workflow.deleteTemplate, { origin: 'repo', id: 'a' })).toEqual(result)
    }
    await settle()
    expect(mocks.readTemplateLists).not.toHaveBeenCalled()
  })

  it('Vorgaben anlegen: eine angelegte Datei liest neu, nur übersprungene nicht', async () => {
    mocks.workflowConfigState.mockResolvedValue(
      config('local', { config: defaultConfig(titles, 'p {{file}}', 'f {{name}}', 'b {{name}}') })
    )
    mocks.seedBuiltinTemplates.mockResolvedValue([
      { id: 'a', action: 'skip', reason: 'exists' },
      { id: 'b', action: 'create' }
    ])
    await call(workflow.seedTemplates, { origin: 'repo' })
    await vi.waitFor(() => expect(sentTo(ost, workflow.templatesChanged)).toHaveLength(1))
    expect(sentTo(west, workflow.templatesChanged)).toEqual([])

    vi.clearAllMocks()
    mocks.seedBuiltinTemplates.mockResolvedValue([
      { id: 'a', action: 'skip', reason: 'exists' },
      { id: 'b', action: 'skip', reason: 'failed' }
    ])
    await call(workflow.seedTemplates, { origin: 'repo' })
    await settle()
    expect(mocks.readTemplateLists).not.toHaveBeenCalled()
  })

  it('ein Fenster, das inzwischen zu ist, bekommt nichts', async () => {
    mocks.writeTemplate.mockResolvedValue({ kind: 'saved', template: {} })
    ost2.destroyed = true
    await call(workflow.saveTemplate, { origin: 'repo', id: 'a', template: {} })
    await vi.waitFor(() => expect(sentTo(ost, workflow.templatesChanged)).toHaveLength(1))
    await settle()
    expect(sentTo(ost2, workflow.templatesChanged)).toEqual([])
  })
})

describe('Wächter der Vorlagen (Änderung von außen)', () => {
  it('meldet sich mit dem lokalen Vorlagenordner an', () => {
    expect(state.localFolder).toMatch(/profil.templates$/)
  })

  it('liest für das Fenster, dessen Wächter etwas sah, und für keins sonst', async () => {
    state.templatesListener!('/ost', ost)
    await vi.waitFor(() =>
      expect(sentTo(ost, workflow.templatesChanged)).toEqual([{ repo: [], local: [], invalid: [], path: '/ost' }])
    )
    expect(sentTo(ost2, workflow.templatesChanged)).toEqual([])
    expect(sentTo(west, workflow.templatesChanged)).toEqual([])
  })

  it('schickt einem zerstörten Fenster nichts', async () => {
    ost.destroyed = true
    state.templatesListener!('/ost', ost)
    await vi.waitFor(() => expect(mocks.readTemplateLists).toHaveBeenCalled())
    await settle()
    expect(ost.send).not.toHaveBeenCalled()
  })

  it('protokolliert einen Lesefehler, statt ihn zu werfen', async () => {
    mocks.readTemplateLists.mockRejectedValue(new Error('kaputt'))
    state.templatesListener!('/ost', ost)
    await vi.waitFor(() => expect(mocks.log.error).toHaveBeenCalledWith('Vorlagen lesen', expect.any(Error)))
    expect(ost.send).not.toHaveBeenCalled()
  })
})

describe('Zuhörer des Boards (technik/165)', () => {
  it('entstehen nicht in den Routen: routeWorkflow allein meldet nichts an', () => {
    state.templatesListener = undefined
    state.configListener = undefined
    routeWorkflow(
      { handle: () => ({ dispose() {} }), on: () => ({ dispose() {} }) } as unknown as AppRouter,
      {
        files,
        appData: {} as AppData,
        appFiles: { file: (name: string) => name },
        registry: { environmentOf: () => null, environmentPages: () => [] },
        log: mocks.log
      } as unknown as WorkflowParts
    )
    expect(state.templatesListener).toBeUndefined()
    expect(state.configListener).toBeUndefined()
  })

  it('werden mit dispose() beide freigegeben', () => {
    expect(state.released).toBe(0)
    following.dispose()
    expect(state.released).toBe(2)
  })

  it('protokolliert eine Ablehnung beim Lesen der Konfiguration, statt sie offen zu lassen', async () => {
    mocks.workflowConfigState.mockRejectedValue(new Error('kaputt'))
    state.configListener!('/ost', ost)
    await vi.waitFor(() =>
      expect(mocks.log.error).toHaveBeenCalledWith('Konfiguration des Boards lesen', expect.any(Error))
    )
    expect(ost.send).not.toHaveBeenCalled()
  })

  it('melden bei geänderter Konfiguration den neuen Stand dem Fenster', async () => {
    const after = config('repo')
    mocks.workflowConfigState.mockResolvedValue(after)
    state.configListener!('/ost', ost)
    await vi.waitFor(() => expect(sentTo(ost, workflow.configChanged)).toEqual([after]))
  })
})

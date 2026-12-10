import { join } from 'node:path'
import type * as v from 'valibot'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { OutputOf } from '../../../../../src/shared/contract/define'
import { workflow } from '../../../../../src/shared/contract/workflow'
import { defaultConfig } from '../../../../../src/shared/workflow/config'
import type { WorkflowConfigState } from '../../../../../src/shared/workflow/model'
import { followWorkflow, routeWorkflow, type WorkflowParts } from '../../../../../src/main/ipc/routes/workflow'
import { saveWorkflowConfig, workflowDefaults } from '../../../../../src/main/workflow/config-store'
import { readTicketImage, ticketImageToOpen } from '../../../../../src/main/workflow/images'
import { resolveRoot } from '../../../../../src/main/workflow/read'
import { checkReference } from '../../../../../src/main/workflow/write-queue'
import type { AppData } from '../../../../../src/main/ports/app-data'
import type { Page } from '../../../../../src/main/ports/page'
import { memoryFiles } from '../../../../fakes/memory-files'
import { routeHarness, type RouteHarness } from '../../../../support/route-harness'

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
  copyOfTicket: vi.fn(),
  openPath: vi.fn(),
  log: { error: vi.fn(), info: vi.fn() }
}))

vi.mock('../../../../../src/main/explorer/entries', () => ({ resolveEntry: vi.fn() }))
vi.mock('../../../../../src/main/workflow/config-store', () => ({
  saveWorkflowConfig: vi.fn(),
  storedWorkflowEntry: vi.fn(),
  workflowDefaults: vi.fn()
}))
vi.mock('../../../../../src/main/workflow/images', () => ({ readTicketImage: vi.fn(), ticketImageToOpen: vi.fn() }))
vi.mock('../../../../../src/main/workflow/read', () => ({ resolveRoot: vi.fn() }))
vi.mock('../../../../../src/main/workflow/worktree-board', () => ({ copyOfTicket: mocks.copyOfTicket }))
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
/** Die Wächter des Boards, ersetzt: Die Zuhörer merkt sich der Test (technik/165, 170). */
const board = {
  state: {},
  watch: {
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
  }
}

let route: RouteHarness<Page>

function contentsOf(name: string): FakeContents {
  const contents: FakeContents = { name, destroyed: false, isDestroyed: () => contents.destroyed, send: vi.fn() }
  return contents
}
const windowOf = (path: string, contents: FakeContents): FakeWindow => ({ environment: { path }, contents })

const ost = contentsOf('ost-1')
const ost2 = contentsOf('ost-2')
const west = contentsOf('west')

/** Ruft eine Anfrage so auf, als käme sie aus einem Fenster der Umgebung `folder`. */
const call = <E extends Parameters<RouteHarness<Page>['call']>[0]>(
  entry: E,
  input: v.InferInput<E['input']>,
  folder = '/ost'
): Promise<OutputOf<E>> => route.call(entry, input, { environment: folder } as unknown as Page)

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

/** Eine Vorlage, wie die Oberfläche sie schickt, und wie die Route sie gespeichert meldet. */
const content = { name: 'Bauen', description: '', entries: [], defaults: [], prompt: 'p' }
const saved = { kind: 'saved', template: { id: 'a', origin: 'local', ...content } } as const

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 5))
const sentTo = (contents: FakeContents, entry: { channel: string }): unknown[] =>
  contents.send.mock.calls.filter(([channel]) => channel === entry.channel).map(([, value]) => value)

let following: { dispose(): void }

beforeEach(() => {
  vi.clearAllMocks()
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
  const parts = {
    files,
    board,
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
    shell: { openPath: mocks.openPath },
    log: mocks.log
  } as unknown as WorkflowParts
  route = routeHarness<Page>((router) => routeWorkflow(router, parts))
  // Die Zuhörer entstehen im Zusammenbau, nicht in den Routen (technik/165).
  following = followWorkflow(parts)
})

describe('Bilder und „Datei öffnen“ eines Tickets aus einem Worktree (worktree-management/12)', () => {
  const TICKET = '.scratch/board/issues/12-karte.md'

  it('liest ein Bild aus dem Ordner der geltenden Fassung, sonst aus der Umgebung', async () => {
    vi.mocked(readTicketImage).mockResolvedValue({ kind: 'missing' })
    mocks.copyOfTicket.mockResolvedValueOnce('/ost.worktrees/board')
    await call(workflow.ticketImage, { ticket: TICKET, src: 'assets/a.png' })
    expect(mocks.copyOfTicket).toHaveBeenCalledWith(board.state, files, '/ost', TICKET)
    expect(readTicketImage).toHaveBeenLastCalledWith(files, '/ost.worktrees/board', TICKET, 'assets/a.png')
    mocks.copyOfTicket.mockResolvedValueOnce(undefined)
    await call(workflow.ticketImage, { ticket: TICKET, src: 'assets/a.png' })
    expect(readTicketImage).toHaveBeenLastCalledWith(files, '/ost', TICKET, 'assets/a.png')
  })

  it('öffnet die Datei im Worktree mit dem System; gilt der Hauptordner, öffnet nichts', async () => {
    mocks.copyOfTicket.mockResolvedValueOnce(undefined)
    expect(await call(workflow.openTicketFile, { path: TICKET })).toEqual({ kind: 'main' })
    expect(mocks.openPath).not.toHaveBeenCalled()
    mocks.copyOfTicket.mockResolvedValueOnce('/ost.worktrees/board')
    mocks.openPath.mockResolvedValueOnce(null)
    expect(await call(workflow.openTicketFile, { path: TICKET })).toEqual({ kind: 'opened' })
    expect(mocks.openPath).toHaveBeenCalledWith(
      join('/ost.worktrees/board', '.scratch', 'board', 'issues', '12-karte.md')
    )
    mocks.copyOfTicket.mockResolvedValueOnce('/ost.worktrees/board')
    mocks.openPath.mockResolvedValueOnce('kein Programm')
    expect(await call(workflow.openTicketFile, { path: TICKET })).toEqual({ kind: 'failed' })
  })

  it('öffnet ein Bild der Fassung im Worktree mit dem System, aufgelöst im Hauptprozess', async () => {
    mocks.copyOfTicket.mockResolvedValueOnce(undefined)
    expect(await call(workflow.openTicketImage, { ticket: TICKET, src: 'assets/a.png' })).toEqual({ kind: 'main' })
    expect(ticketImageToOpen).not.toHaveBeenCalled()
    mocks.copyOfTicket.mockResolvedValueOnce('/ost.worktrees/board')
    vi.mocked(ticketImageToOpen).mockResolvedValueOnce('/echt/a.png')
    mocks.openPath.mockResolvedValueOnce(null)
    expect(await call(workflow.openTicketImage, { ticket: TICKET, src: 'assets/a.png' })).toEqual({ kind: 'opened' })
    expect(mocks.copyOfTicket).toHaveBeenLastCalledWith(board.state, files, '/ost', TICKET)
    expect(ticketImageToOpen).toHaveBeenCalledWith(files, '/ost.worktrees/board', TICKET, 'assets/a.png')
    expect(mocks.openPath).toHaveBeenCalledWith('/echt/a.png')
  })

  it('öffnet nichts, wenn das Bild nicht im Ordner der Fassung liegt, und meldet es', async () => {
    mocks.copyOfTicket.mockResolvedValueOnce('/ost.worktrees/board')
    vi.mocked(ticketImageToOpen).mockResolvedValueOnce(undefined)
    expect(await call(workflow.openTicketImage, { ticket: TICKET, src: '../../x.png' })).toEqual({ kind: 'failed' })
    expect(mocks.openPath).not.toHaveBeenCalled()
    mocks.copyOfTicket.mockResolvedValueOnce('/ost.worktrees/board')
    vi.mocked(ticketImageToOpen).mockResolvedValueOnce('/echt/a.png')
    mocks.openPath.mockResolvedValueOnce('kein Programm')
    expect(await call(workflow.openTicketImage, { ticket: TICKET, src: 'assets/a.png' })).toEqual({ kind: 'failed' })
  })
})

describe('workflow.saveConfig („Speichern“ im Einstellungsdialog)', () => {
  const input = { config: defaultConfig(titles, 'p', 'f', 'b'), hash: 'h1' }

  beforeEach(() => {
    vi.mocked(workflowDefaults).mockReturnValue(defaultConfig(titles, 'p', 'f', 'b'))
    vi.mocked(resolveRoot).mockResolvedValue({ path: '/ost/.scratch' })
  })

  it('weist einen unbrauchbaren Ordner mit dem Grund ab, ohne zu schreiben', async () => {
    vi.mocked(resolveRoot).mockResolvedValue({ problem: 'not-folder' })
    expect(await call(workflow.saveConfig, input)).toEqual({ kind: 'invalid', problem: 'not-folder' })
    expect(mocks.writeRepoConfig).not.toHaveBeenCalled()
    expect(saveWorkflowConfig).not.toHaveBeenCalled()
  })

  it('lässt einen Ordner zu, den es noch nicht gibt', async () => {
    vi.mocked(resolveRoot).mockResolvedValue({ problem: 'missing' })
    vi.mocked(checkReference).mockResolvedValue({ kind: 'invalid' } as never)
    mocks.workflowConfigState.mockResolvedValue(config('local'))
    expect((await call(workflow.saveConfig, { ...input, hash: undefined })).kind).toBe('saved')
  })

  it('weist einen fehlenden Ordner hinter einem Verweis nach draußen ab', async () => {
    vi.mocked(resolveRoot).mockResolvedValue({ problem: 'missing' })
    vi.mocked(checkReference).mockResolvedValue(undefined)
    expect(await call(workflow.saveConfig, input)).toEqual({ kind: 'invalid', problem: 'outside' })
  })

  it('meldet „changed“ mit dem neuen Stand, wenn der Dialog einen anderen Stand bearbeitet hat', async () => {
    const before = config('repo', { hash: 'h2' })
    mocks.workflowConfigState.mockResolvedValue(before)
    expect(await call(workflow.saveConfig, input)).toEqual({ kind: 'changed', state: before })
    expect(sentTo(ost, workflow.configChanged)).toEqual([before])
    expect(mocks.writeRepoConfig).not.toHaveBeenCalled()
  })

  it('schreibt bei vorhandener Datei ins Repository und sagt den Fenstern Bescheid', async () => {
    const after = config('repo', { hash: 'h3' })
    mocks.workflowConfigState.mockResolvedValueOnce(config('repo')).mockResolvedValue(after)
    mocks.writeRepoConfig.mockResolvedValue({ kind: 'saved', hash: 'h3' })
    expect(await call(workflow.saveConfig, input)).toEqual({ kind: 'saved', state: after })
    expect(mocks.writeRepoConfig).toHaveBeenCalledWith(files, '/ost', expect.anything(), 'h1', true)
    expect(sentTo(ost2, workflow.configChanged)).toEqual([after])
    expect(sentTo(west, workflow.configChanged)).toEqual([])
  })

  it('gibt einen Fehler beim Schreiben unverändert weiter und sagt keinem Fenster etwas', async () => {
    const failed = { kind: 'failed', reason: 'locked', entry: '.minimap/workflow.json' }
    mocks.workflowConfigState.mockResolvedValue(config('repo'))
    mocks.writeRepoConfig.mockResolvedValue(failed)
    expect(await call(workflow.saveConfig, input)).toEqual(failed)
    expect(sentTo(ost, workflow.configChanged)).toEqual([])
  })

  it('meldet „changed“, wenn die Datei zwischendurch geändert wurde', async () => {
    const after = config('repo', { hash: 'h9' })
    mocks.workflowConfigState.mockResolvedValueOnce(config('repo')).mockResolvedValue(after)
    mocks.writeRepoConfig.mockResolvedValue({ kind: 'conflict' })
    expect(await call(workflow.saveConfig, input)).toEqual({ kind: 'changed', state: after })
    expect(sentTo(ost, workflow.configChanged)).toEqual([after])
  })

  it('speichert ohne Repository-Datei lokal und sagt den Fenstern Bescheid', async () => {
    const after = config('local', { config: { ...config('local').config, root: 'plan' } })
    mocks.workflowConfigState.mockResolvedValueOnce(config('local')).mockResolvedValue(after)
    expect(await call(workflow.saveConfig, { ...input, hash: undefined })).toEqual({ kind: 'saved', state: after })
    expect(saveWorkflowConfig).toHaveBeenCalledTimes(1)
    expect(sentTo(ost, workflow.configChanged)).toEqual([after])
  })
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

  it('meldet „failed“ mit Grund und Eintrag und sagt keinem Fenster etwas', async () => {
    mocks.workflowConfigState.mockResolvedValue(config('local'))
    const failed = { kind: 'failed', reason: 'locked', entry: '.minimap/workflow.json' }
    mocks.writeRepoConfig.mockResolvedValue(failed)
    expect(await call(workflow.storeConfigInRepo, undefined)).toEqual(failed)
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
    mocks.writeTemplate.mockResolvedValue(saved)
    await call(workflow.saveTemplate, { origin: 'local', id: 'a', template: content })
    await vi.waitFor(() => expect(west.send).toHaveBeenCalled())
    expect(sentTo(west, workflow.templatesChanged)).toEqual([{ repo: [], local: [], invalid: [], path: '/west' }])
    expect(sentTo(ost, workflow.templatesChanged)).toHaveLength(1)
    expect(sentTo(ost2, workflow.templatesChanged)).toHaveLength(1)
    // Jedes Fenster liest mit dem Ordner seiner eigenen Umgebung und dem lokalen Ordner.
    expect(mocks.readTemplateLists).toHaveBeenCalledWith(files, '/west', expect.stringMatching(/templates$/))
  })

  it('speichern im Repository: nur die Fenster dieser Umgebung', async () => {
    mocks.writeTemplate.mockResolvedValue(saved)
    await call(workflow.saveTemplate, { origin: 'repo', id: 'a', template: content })
    await vi.waitFor(() => expect(ost.send).toHaveBeenCalled())
    await settle()
    expect(sentTo(ost, workflow.templatesChanged)).toHaveLength(1)
    expect(sentTo(ost2, workflow.templatesChanged)).toHaveLength(1)
    expect(sentTo(west, workflow.templatesChanged)).toEqual([])
  })

  it.each([
    { kind: 'changed' },
    { kind: 'exists' },
    { kind: 'refused' },
    { kind: 'failed', reason: 'locked', entry: 'a.json' }
  ])('speichern mit Ergebnis %j: nichts wird gemeldet, das Ergebnis geht durch', async (result) => {
    mocks.writeTemplate.mockResolvedValue(result)
    expect(await call(workflow.saveTemplate, { origin: 'local', id: 'a', template: content })).toEqual(result)
    await settle()
    expect(mocks.readTemplateLists).not.toHaveBeenCalled()
    expect(sentTo(ost, workflow.templatesChanged)).toEqual([])
  })

  it('löschen: nur „deleted“ liest neu', async () => {
    mocks.deleteTemplate.mockResolvedValue({ kind: 'deleted' })
    await call(workflow.deleteTemplate, { origin: 'repo', id: 'a' })
    await vi.waitFor(() => expect(sentTo(ost, workflow.templatesChanged)).toHaveLength(1))

    vi.clearAllMocks()
    for (const result of [
      { kind: 'missing' },
      { kind: 'changed' },
      { kind: 'refused' },
      { kind: 'failed', reason: 'locked', entry: 'a.json' }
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
    mocks.writeTemplate.mockResolvedValue(saved)
    ost2.destroyed = true
    await call(workflow.saveTemplate, { origin: 'repo', id: 'a', template: content })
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
    routeHarness<Page>((router) =>
      routeWorkflow(router, {
        files,
        board,
        appData: {} as AppData,
        appFiles: { file: (name: string) => name },
        registry: { environmentOf: () => null, environmentPages: () => [] },
        log: mocks.log
      } as unknown as WorkflowParts)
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

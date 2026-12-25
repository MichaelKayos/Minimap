/** Der Haupt-Teil von Azure DevOps (azure-devops/02, 03, 04, 05) am echten Router, mit Schalter der Liste und API v1 des Kerns. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { jsonSettings } from '@src/main/adapters/app-data/settings'
import { azureDevOpsMain } from '@src/main/ipc/plugins/azure-devops'
import { mainPlugins } from '@src/main/ipc/plugins'
import type { CoreApiClient } from '@src/main/ipc/plugins/core-context'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import { createTraceStore } from '@src/main/diagnostics/trace-store'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { AzureDevOps } from '@src/main/ports/azure-devops'
import { createSettings } from '@src/main/settings'
import { absolutePath, entryPath } from '@src/shared/brands'
import type { BacklogState } from '@src/shared/azure-devops/backlog'
import { azureDevOps } from '@src/shared/contract/azure-devops'
import { fakeAppData } from '@tests/fakes/app-data'
import { fakeAzureDevOps, fakeAzureWrites } from '@tests/fakes/azure-devops'
import { fakePage } from '@tests/fakes/connection'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { memoryFiles } from '@tests/fakes/memory-files'
import { routeHarness } from '@tests/support/route-harness'
import { testGitMain } from './test-git-main'

const scopes = createConnectionScopes(vi.fn())
afterEach(() => scopes.dispose())

const nord = { organization: 'nordlicht', project: 'Nordlicht App' }
const FILE = '.minimap/azure-devops/connection.json'

/** Der Client der API v1, nur mit den Daten der Erweiterung. */
function dataClient() {
  let data: Record<string, unknown> = {}
  const extensionApi = {
    loadData: async () => ({ data: structuredClone(data) }),
    saveData: async (input: { data: Record<string, unknown> }) => {
      data = structuredClone(input.data)
      return { saved: true }
    }
  }
  const client = new Proxy({ extensionApi } as Record<string, object>, {
    get: (target, area: string) => target[area] ?? new Proxy({}, { get: () => () => () => undefined })
  })
  return { client: (() => client) as unknown as CoreApiClient, data: () => data }
}

function setUp(folder = '/repo') {
  const files = memoryFiles({})
  const watcher = fakeFileWatcher()
  const azure = fakeAzureDevOps()
  const { project } = azure
  project.mockResolvedValue({ value: { id: 'a1', name: 'Nordlicht App' } })
  const environment = { path: absolutePath(folder), name: 'repo' }
  const pages: ReturnType<typeof fakePage>[] = []
  const openPort = vi.fn<(appFiles: { file(name: string): string }) => AzureDevOps>(() => azure)
  const log = { error: vi.fn(), info: vi.fn() }
  const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
  const api = dataClient()
  const parts = {
    ports: {
      azureDevOps: openPort,
      azurePullRequestWrites: () => fakeAzureWrites(),
      azureOrigin: async () => 'https://dev.azure.com/nordlicht/Nordlicht%20App/_git/app'
    },
    appFiles: { file: (name: string) => `/app-daten/${name}` },
    files,
    watcher,
    log,
    registry: {
      environmentOf: () => (folder ? environment : null),
      environmentPages: () => pages.map((page) => ({ environment, page }))
    },
    scopes
  }
  const route = routeHarness((router) =>
    switchMainPlugins([azureDevOpsMain], router, parts as never, log, { settings, coreApi: api.client })
  )
  return { route, project, azure, openPort, pages, files, watcher, settings, log, data: api.data }
}

/** Ein Aufruf des Projekts, der erst mit dem Abbruch endet. */
const untilAborted: AzureDevOps['project'] = (_, signal) =>
  new Promise((resolve) => signal.addEventListener('abort', () => resolve({ reason: 'cancelled' })))

describe('Haupt-Teil von Azure DevOps', () => {
  it('steht in der Liste der Haupt-Teile', () => {
    expect(mainPlugins(createTraceStore().ports, testGitMain()).map(({ plugin }) => plugin.id)).toContain(
      'azure-devops'
    )
  })

  it('verbindet und trennt den Ordner des Fensters; die Bestätigung liegt in den Daten der Erweiterung', async () => {
    const { route, files, data } = setUp()
    const page = fakePage(1)
    expect(await route.call(azureDevOps.state, undefined, page)).toEqual({ kind: 'none', suggestion: nord })
    expect(await route.call(azureDevOps.connect, nord, page)).toEqual({
      value: { kind: 'connected', connection: nord }
    })
    expect([...files.contents().keys()]).toEqual([FILE])
    expect(data()).toEqual({ '/repo': { folder: '/repo', connection: { ...nord, name: nord.project } } })
    expect(await route.call(azureDevOps.disconnect, nord, page)).toEqual({ value: { kind: 'none', suggestion: nord } })
    expect([...files.contents().keys()]).toEqual([])
    expect(data()).toEqual({})
  })

  it('ohne offenen Ordner gibt es keine Verbindung', async () => {
    const { route, project } = setUp('')
    const page = fakePage(1)
    expect(await route.call(azureDevOps.state, undefined, page)).toEqual({ kind: 'none' })
    expect(await route.call(azureDevOps.connect, nord, page)).toEqual({ reason: 'unavailable' })
    expect(await route.call(azureDevOps.disconnect, nord, page)).toEqual({ reason: 'unavailable' })
    await route.call(azureDevOps.cancel, undefined, page)
    expect(project).not.toHaveBeenCalled()
  })

  it('Abbrechen endet mit „cancelled“ und ohne Datei', async () => {
    const { route, project, files } = setUp()
    project.mockImplementationOnce(untilAborted)
    const page = fakePage(1)
    const running = route.call(azureDevOps.connect, nord, page)
    await vi.waitFor(() => expect(project).toHaveBeenCalledOnce())
    await route.call(azureDevOps.cancel, undefined, page)
    expect(await running).toEqual({ reason: 'cancelled' })
    expect([...files.contents().keys()]).toEqual([])
  })

  it('schließt das Fenster, endet die Prüfung', async () => {
    const { route, project } = setUp()
    project.mockImplementationOnce(untilAborted)
    const page = fakePage(1)
    const running = route.call(azureDevOps.connect, nord, page)
    await vi.waitFor(() => expect(project).toHaveBeenCalledOnce())
    scopes.endScopeOf(page)
    expect(await running).toEqual({ reason: 'cancelled' })
  })

  it('abgeschaltet endet die Prüfung und die Route; eingeschaltet geht es ohne Neustart weiter', async () => {
    const { route, project, settings } = setUp()
    project.mockImplementationOnce(untilAborted)
    const page = fakePage(1)
    const running = route.call(azureDevOps.connect, nord, page)
    await vi.waitFor(() => expect(project).toHaveBeenCalledOnce())
    settings.set('pluginSwitches', { 'azure-devops': 'off' })
    expect(await running).toEqual({ reason: 'cancelled' })
    await expect(route.call(azureDevOps.state, undefined, page)).rejects.toThrow()
    settings.set('pluginSwitches', {})
    expect(await route.call(azureDevOps.connect, nord, page)).toEqual({
      value: { kind: 'connected', connection: nord }
    })
  })

  it('protokolliert bei einem Fehlschlag nichts', async () => {
    const { route, project, log } = setUp()
    project.mockResolvedValueOnce({ reason: 'signed-out' })
    expect(await route.call(azureDevOps.connect, nord, fakePage(1))).toEqual({ reason: 'signed-out' })
    expect(log.error).not.toHaveBeenCalled()
    expect(log.info).not.toHaveBeenCalled()
  })
})

describe('Abruf über die Route (azure-devops/03)', () => {
  const item = { id: 1, revision: 1, title: 'Eins', type: 'Bug', state: 'New', texts: {} }

  async function connected() {
    const setting = setUp()
    const { azure, route, pages } = setting
    azure.workItemTypes.mockResolvedValue({ value: [] })
    azure.openWorkItemIds.mockResolvedValue({ value: [1] })
    azure.workItemTextFields.mockResolvedValue({ value: ['reproSteps'] })
    azure.workItems.mockResolvedValue({ value: [item] })
    const [first, second] = [fakePage(1), fakePage(2)]
    pages.push(first, second)
    await route.call(azureDevOps.connect, nord, first)
    return { ...setting, first, second }
  }
  const waits = ({ azure }: Awaited<ReturnType<typeof connected>>) =>
    azure.workItems.mockImplementationOnce(
      (_, _ids, _texts, signal) =>
        new Promise((resolve) => signal.addEventListener('abort', () => resolve({ reason: 'cancelled' })))
    )
  const fetching = (page: ReturnType<typeof fakePage>) =>
    page.send.mock.calls.filter(([channel]) => channel === azureDevOps.backlogChanged.channel).map(([, value]) => value)

  it('schreibt die Dateien und meldet den Fortschritt an alle Fenster des Ordners', async () => {
    const { route, files, first, second } = await connected()
    expect(await route.call(azureDevOps.fetch, undefined, first)).toEqual({ value: { incomplete: false, kept: [] } })
    expect([...files.contents().keys()]).toContain('.minimap/azure-devops/backlog/1.md')
    const none = { items: 0, edited: 0 }
    const after = await route.call(azureDevOps.backlog, undefined, second)
    expect(after).toMatchObject({ items: 1, edited: 0, fetched: { incomplete: false } })
    const steps = [
      { ...none, running: { done: 0 } },
      { ...none, running: { done: 0, total: 1 } },
      { ...none, running: { done: 1, total: 1 } },
      after
    ]
    expect(fetching(first)).toEqual(steps)
    expect(fetching(second)).toEqual(steps)
  })

  it('zwei Fenster, ein Abruf: Das zweite beginnt keinen, sieht ihn und kann ihn abbrechen', async () => {
    const setting = await connected()
    const { route, azure, first, second } = setting
    waits(setting)
    const running = route.call(azureDevOps.fetch, undefined, first)
    await vi.waitFor(() => expect(azure.workItems).toHaveBeenCalledOnce())
    expect(await route.call(azureDevOps.fetch, undefined, second)).toEqual({ reason: 'fetching' })
    expect(await route.call(azureDevOps.backlog, undefined, second)).toMatchObject({ running: { done: 0, total: 1 } })
    await route.call(azureDevOps.cancelFetch, undefined, second)
    expect(await running).toEqual({ reason: 'cancelled' })
  })

  it('schließt das Fenster oder wird die Erweiterung abgeschaltet, endet der Abruf', async () => {
    const setting = await connected()
    const { route, azure, settings, first, second } = setting
    waits(setting)
    const closed = route.call(azureDevOps.fetch, undefined, first)
    await vi.waitFor(() => expect(azure.workItems).toHaveBeenCalledOnce())
    scopes.endScopeOf(first)
    expect(await closed).toEqual({ reason: 'cancelled' })
    waits(setting)
    const switched = route.call(azureDevOps.fetch, undefined, second)
    await vi.waitFor(() => expect(azure.workItems).toHaveBeenCalledTimes(2))
    settings.set('pluginSwitches', { 'azure-devops': 'off' })
    expect(await switched).toEqual({ reason: 'cancelled' })
  })

  /** Ein Abruf, der wegen einer von Hand geänderten Datei wartet. */
  async function asking() {
    const setting = await connected()
    const { route, files, azure, first } = setting
    await route.call(azureDevOps.fetch, undefined, first)
    const file = entryPath('.minimap/azure-devops/backlog/1.md')
    const root = absolutePath('/repo')
    await files.update(root, file, (text) => `${text}Notiz\n`)
    const text = async () => {
      const read = await files.readText(root, file)
      return 'reason' in read ? undefined : read.text
    }
    const edited = await text()
    azure.workItems.mockResolvedValue({ value: [{ ...item, title: 'Zwei' }] })
    const running = route.call(azureDevOps.fetch, undefined, first)
    const question = () => (fetching(first).at(-1) as BacklogState).question
    await vi.waitFor(() => expect(question()).toBeDefined())
    return { ...setting, running, text, edited, question: question() }
  }
  const overwrite = (id = '') => ({ question: id, answer: 'overwrite' as const })

  it('fragt nur das Fenster, das abruft; auch wer später liest, sieht die Frage', async () => {
    const { route, first, second, question, running, text } = await asking()
    expect(question?.files).toEqual([{ file: '1.md', title: 'Eins', change: 'update' }])
    expect(await route.call(azureDevOps.backlog, undefined, first)).toMatchObject({ question })
    expect(await route.call(azureDevOps.backlog, undefined, second)).not.toHaveProperty('question')
    expect(fetching(second).filter((state) => (state as BacklogState).question)).toEqual([])
    await route.call(azureDevOps.answerOverwrite, overwrite(question?.id), first)
    expect(await running).toEqual({ value: { incomplete: false, kept: [] } })
    expect(await text()).toContain('# Zwei')
    expect(await route.call(azureDevOps.backlog, undefined, first)).not.toHaveProperty('question')
  })

  it('eine Antwort aus einem anderen Fenster oder mit falscher Kennung zählt nicht; Abbrechen lässt alles stehen', async () => {
    const { route, first, second, question, running, text, edited } = await asking()
    await route.call(azureDevOps.answerOverwrite, overwrite(question?.id), second)
    await route.call(azureDevOps.answerOverwrite, overwrite('geraten'), first)
    expect(await route.call(azureDevOps.backlog, undefined, first)).toMatchObject({ question })
    await route.call(azureDevOps.cancelFetch, undefined, first)
    expect(await running).toEqual({ reason: 'cancelled' })
    expect(await text()).toBe(edited)
  })

  it('schließt das Fenster während der Frage, wird nichts überschrieben', async () => {
    const { first, running, text, edited } = await asking()
    scopes.endScopeOf(first)
    expect(await running).toEqual({ reason: 'cancelled' })
    expect(await text()).toBe(edited)
  })

  describe('Liste und Dateien (azure-devops/05)', () => {
    const one = entryPath('.minimap/azure-devops/backlog/1.md')
    const folder = '/repo/.minimap/azure-devops'
    const eins = { id: 1, title: 'Eins', type: 'Bug', state: 'New', edited: false }

    it('liest die Liste aus den Dateien; nach dem Trennen ist sie leer, die Dateien bleiben', async () => {
      const { route, files, first, second } = await connected()
      await route.call(azureDevOps.fetch, undefined, first)
      expect(await route.call(azureDevOps.items, undefined, second)).toEqual([eins])
      await route.call(azureDevOps.disconnect, nord, first)
      expect(await route.call(azureDevOps.items, undefined, second)).toEqual([])
      expect([...files.contents().keys()]).toEqual([one])
    })

    it('ändert sich eine Datei, meldet er den Stand nur dem Fenster, das die Seite zeigt', async () => {
      const { route, files, watcher, first, second } = await connected()
      await route.call(azureDevOps.fetch, undefined, first)
      route.send(azureDevOps.watch, undefined, first)
      const [before, other] = [fetching(first).length, fetching(second).length]
      await files.update(absolutePath('/repo'), one, (text) => text?.replace('Eins', 'Zwei'))
      watcher.at(folder)?.touch('backlog/1.md')
      await vi.waitFor(() => expect(fetching(first)).toHaveLength(before + 1))
      expect(fetching(first).at(-1)).toMatchObject({ items: 1, edited: 1 })
      expect(fetching(second)).toHaveLength(other)
      expect(await route.call(azureDevOps.items, undefined, first)).toMatchObject([{ title: 'Zwei', edited: true }])
    })

    it('der Wächter endet mit der Seite, mit dem Fenster und mit der Erweiterung', async () => {
      const { route, watcher, settings, first, second } = await connected()
      route.send(azureDevOps.watch, undefined, first)
      expect(watcher.at(folder)).toBeDefined()
      route.send(azureDevOps.unwatch, undefined, first)
      expect(watcher.at(folder)).toBeUndefined()
      route.send(azureDevOps.watch, undefined, first)
      scopes.endScopeOf(first)
      expect(watcher.at(folder)).toBeUndefined()
      route.send(azureDevOps.watch, undefined, second)
      settings.set('pluginSwitches', { 'azure-devops': 'off' })
      expect(watcher.at(folder)).toBeUndefined()
    })

    it('während eines Abrufs schweigt der Wächter', async () => {
      const setting = await connected()
      const { route, azure, watcher, first, second } = setting
      route.send(azureDevOps.watch, undefined, second)
      waits(setting)
      const running = route.call(azureDevOps.fetch, undefined, first)
      await vi.waitFor(() => expect(azure.workItems).toHaveBeenCalledOnce())
      const before = fetching(second).length
      watcher.at(folder)?.rescan()
      await new Promise((resolve) => setTimeout(resolve, 400))
      expect(fetching(second)).toHaveLength(before)
      await route.call(azureDevOps.cancelFetch, undefined, first)
      await running
    })

    it('ohne offenen Ordner gibt es weder Liste noch Wächter', async () => {
      const { route, watcher } = setUp('')
      expect(await route.call(azureDevOps.items, undefined, fakePage(1))).toEqual([])
      route.send(azureDevOps.watch, undefined, fakePage(1))
      expect(watcher.watches).toEqual([])
    })
  })

  it('ohne offenen Ordner gibt es weder Stand noch Abruf', async () => {
    const { route, azure } = setUp('')
    const page = fakePage(1)
    expect(await route.call(azureDevOps.backlog, undefined, page)).toEqual({ items: 0, edited: 0 })
    expect(await route.call(azureDevOps.fetch, undefined, page)).toEqual({ reason: 'unavailable' })
    await route.call(azureDevOps.cancelFetch, undefined, page)
    expect(azure.workItemTypes).not.toHaveBeenCalled()
  })
})

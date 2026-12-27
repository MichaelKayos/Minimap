/** Gemeinsames der Tests zum Abruf: Dateien im Speicher und ein Port, der ein Projekt nachstellt. */
import { expect, vi } from 'vitest'
import {
  createAzureBacklog,
  createAzureConnections,
  createConfirmations,
  createFetchLog,
  createFolderRecords,
  createKeptAnswers,
  createTeamRecords,
  type FetchWindow
} from '@src/main/azure-devops'
import type { WorkItem, WorkItemType } from '@src/main/ports/azure-devops'
import type { BacklogState } from '@src/shared/azure-devops/backlog'
import { absolutePath, entryPath, type AbsolutePath } from '@src/shared/brands'
import { fakeAzureDevOps } from '@tests/fakes/azure-devops'
import { memoryFiles } from '@tests/fakes/memory-files'
import { memoryExtensionData } from './extension-data'

export const root = absolutePath('/repo')
export const nord = { organization: 'nordlicht', project: 'Nordlicht App' }
export const FOLDER = '.minimap/azure-devops/backlog/'
export const pathOf = (id: number) => entryPath(`${FOLDER}${id}.md`)
export const open = () => new AbortController().signal

/** Agile und ein eigener Prozess mit übersetzten Namen: „Fertig“ heißt je Art etwas anderes. */
export const agile: WorkItemType[] = [
  {
    name: 'User Story',
    states: [
      { name: 'New', category: 'Proposed' },
      { name: 'Resolved', category: 'Resolved' },
      { name: 'Closed', category: 'Completed' }
    ]
  }
]
export const own: WorkItemType[] = [
  {
    name: 'Anforderung',
    states: [
      { name: 'Neu', category: 'Proposed' },
      { name: 'Fertig', category: 'InProgress' },
      { name: 'Abgenommen', category: 'Completed' }
    ]
  },
  { name: 'Fehler', states: [{ name: 'Fertig', category: 'Completed' }] }
]
export const itemOf = (id: number, change: Partial<WorkItem> = {}): WorkItem => ({
  id,
  revision: 1,
  title: `Eintrag ${id}`,
  type: 'User Story',
  state: 'New',
  texts: {},
  ...change
})
export const range = (count: number) => Array.from({ length: count }, (_, index) => index + 1)

export async function setUp(project: WorkItem[] = [itemOf(1), itemOf(2)], types = agile) {
  const files = memoryFiles({})
  const data = memoryExtensionData()
  const azure = fakeAzureDevOps()
  const service = { items: project }
  azure.project.mockImplementation(async ({ project }) => ({ value: { id: 'a1', name: project } }))
  azure.workItemTypes.mockResolvedValue({ value: types })
  azure.openWorkItemIds.mockImplementation(async (_, known, limit) => {
    const closed = (item: WorkItem) =>
      known
        .find(({ name }) => name === item.type)
        ?.states.some(({ name, category }) => name === item.state && ['Completed', 'Removed'].includes(category))
    return {
      value: service.items
        .filter((item) => !closed(item))
        .flatMap(({ id }) => id)
        .slice(0, limit)
    }
  })
  azure.workItemTextFields.mockResolvedValue({ value: ['description', 'reproSteps', 'criteria'] })
  azure.workItems.mockImplementation(async (_, ids) => ({
    value: service.items.filter(({ id }) => ids.includes(id))
  }))
  azure.workItemStandings.mockImplementation(async (_, ids) => ({
    value: service.items
      .filter(({ id }) => ids.includes(id))
      .map(({ id, revision, type, state }) => ({ id, revision, type, state, project: nord.project }))
  }))
  azure.teams.mockResolvedValue({ value: [] })
  const records = createFolderRecords(data.api)
  const connections = createAzureConnections({
    azure,
    readOrigin: async () => undefined,
    files,
    confirmations: createConfirmations(records)
  })
  const announce = vi.fn<(path: string, state: BacklogState) => void>()
  const clock = { now: 1_000 }
  const parts = {
    azure,
    files,
    confirmed: (path: AbsolutePath) => connections.confirmed(path),
    log: createFetchLog(records),
    answers: createKeptAnswers(records),
    teams: createTeamRecords(records),
    now: () => clock.now,
    announce
  }
  const backlog = createAzureBacklog(parts)
  await connections.connect(root, nord, open())
  const contents = () => new Map(Array.from(files.contents()).filter(([path]) => path.startsWith(FOLDER)))
  const text = (id: number) => new TextDecoder().decode(files.contents().get(pathOf(id)))
  const put = async (id: number, next: string) => {
    await files.makeFolder(root, entryPath(FOLDER), { parents: true })
    await files.writeText(root, pathOf(id), next, 'any')
  }
  /** Ohne eigene Antwort behält der Nutzer seine Dateien. */
  const ask = vi.fn<FetchWindow['ask']>(async () => 'keep')
  const fetch = (signal = open()) => backlog.fetch(root, { signal, ask })
  return { files, data, azure, service, connections, backlog, announce, clock, contents, text, put, fetch, ask, parts }
}
export type Setting = Awaited<ReturnType<typeof setUp>>

export const complete = { value: { incomplete: false, kept: [] } }

/** Hält das Lesen der Pakete an, bis der Test es weiterlässt oder jemand abbricht. */
export function held({ azure, service }: Setting) {
  let go!: () => void
  azure.workItems.mockImplementationOnce(
    (_, ids, _texts, signal) =>
      new Promise((resolve) => {
        go = () => resolve({ value: service.items.filter(({ id }) => ids.includes(id)) })
        signal.addEventListener('abort', () => resolve({ reason: 'cancelled' }))
      })
  )
  return {
    reached: () => vi.waitFor(() => expect(azure.workItems).toHaveBeenCalled()),
    go: () => go()
  }
}

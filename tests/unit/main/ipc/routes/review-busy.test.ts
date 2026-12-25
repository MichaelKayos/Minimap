import { freeTickets } from '@tests/fakes/ticket-claims'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { jsonBoardConfig } from '@src/main/adapters/app-data/board-config'
import { it, expect, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { routeWorkflowRuns } from '@src/main/ipc/routes/workflow-runs'
import { runningInJournal } from '@src/main/workflows'
import { createWorkflowRuns } from '@src/main/workflows'
import type { AppData } from '@src/main/ports/app-data'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import type { WindowRegistry } from '@src/main/ports/window-registry'
import { memoryAppData } from '@tests/fakes/app-data'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

const root = absolutePath('/projekt')
const path = '.scratch/alpha/issues/02-test.md'
const head = 'a'.repeat(40)
const box = { x: 0, y: 0, width: 20, height: 30 }
const version = { id: 'check', version: 'v1' }
const definition = {
  ...version,
  name: 'Prüfung',
  nodes: [
    { ...box, id: 's', kind: 'start' as const },
    { ...box, id: 'job', kind: 'service' as const, settings: { completion: 'result' } },
    { ...box, id: 'e', kind: 'end' as const }
  ],
  flows: [
    { id: 'one', sourceId: 's', targetId: 'job' },
    { id: 'two', sourceId: 'job', targetId: 'e' }
  ],
  lanes: []
}

/** Ein Prüflauf im Journal, wie ihn eine Hintergrundprüfung vor dem Neustart hinterlässt; die Uhr steht fest. */
function journalRun(data: AppData, runId: string) {
  const runs = createWorkflowRuns(jsonWorkflows(data), root, { now: () => 1000 })
  const started = runs.start(definition, runId, {
    approved: { ...version, file: 'check.json', permissions: [] },
    review: { ...version, path, index: 0, head, hash: 'h' }
  })
  if ('reason' in started) throw Error(started.reason)
  const command = started.commands[0]!
  return {
    complete: () =>
      runs.apply({ kind: 'complete', runId, revision: command.revision, invocationId: command.invocationId }, 1),
    pause: () => runs.apply({ kind: 'pause', runId, revision: command.revision }, 1),
    cancel: () => {
      const listed = runs.list()
      const point = 'runs' in listed ? listed.runs.find((run) => run.runId === runId)?.checkpoints.at(-1) : undefined
      return runs.apply({ kind: 'cancel', runId, revision: point!.state.revision }, point!.sequence)
    }
  }
}

/** Der Hauptprozess nach einem Neustart: noch kein Fenster hat Läufe gelistet. */
function restarted(data: AppData, pages: Page[] = [fakePage(1)]) {
  const entries = pages.map((page) => ({ environment: { name: 'Projekt', path: root }, page }))
  const registry = {
    environmentOf: (page: Page) => entries.find((item) => item.page === page)?.environment ?? null,
    environmentPages: () => entries
  } as unknown as WindowRegistry
  let routes: ReturnType<typeof routeWorkflowRuns> | undefined
  routeHarness<Page>((router) => {
    routes = routeWorkflowRuns(router, {
      claimTicket: freeTickets,
      registry,
      files: memoryFiles({}),
      workflows: jsonWorkflows(data),
      boardConfig: jsonBoardConfig(data),
      git: { workflow: { head: async () => ({ reason: 'failed' }) } }
    })
    return routes
  })
  return routes!
}

const status = (data: AppData, runId: string) => {
  const listed = createWorkflowRuns(jsonWorkflows(data), root).list()
  return 'runs' in listed ? listed.runs.find((run) => run.runId === runId)?.checkpoints.at(-1)?.state.status : undefined
}

it('sperrt die Abnahme nach einem Neustart, solange eine angehaltene Prüfung des Tickets im Journal steht', async () => {
  const { appData } = memoryAppData()
  const run = journalRun(appData, 'run')
  expect(run.pause()).not.toHaveProperty('reason')
  const routes = restarted(appData)
  expect(await routes.reviewBusy(root, path)).toBe(true)
  expect(status(appData, 'run')).toBe('paused')
  expect(await routes.reviewBusy(root, '.scratch/alpha/issues/03-anders.md')).toBe(false)
  expect(run.cancel()).not.toHaveProperty('reason')
  expect(await routes.reviewBusy(root, path)).toBe(false)
  routes.dispose()
})

it('sperrt nicht ewig: Ein beim Neustart unterbrochener Lauf wird wiederhergestellt und gibt frei', async () => {
  const { appData } = memoryAppData()
  journalRun(appData, 'run')
  expect(runningInJournal(jsonWorkflows(appData), root, path)).toBe(true)
  const routes = restarted(appData)
  expect(await routes.reviewBusy(root, path)).toBe(false)
  expect(status(appData, 'run')).toBe('blocked')
  routes.dispose()
})

it('sperrt ohne Fenster der Umgebung allein aus dem Journal', async () => {
  const { appData } = memoryAppData()
  journalRun(appData, 'run')
  const routes = restarted(appData, [])
  expect(await routes.reviewBusy(root, path)).toBe(true)
  routes.dispose()
})

it('hält bei parallelen Berichten bis zum letzten Lauf und gibt nach Abbruch und Abschluss frei', async () => {
  const { appData } = memoryAppData()
  const first = journalRun(appData, 'eins')
  const second = journalRun(appData, 'zwei')
  expect(first.cancel()).not.toHaveProperty('reason')
  expect(runningInJournal(jsonWorkflows(appData), root, path)).toBe(true)
  expect(second.complete()).not.toHaveProperty('reason')
  expect(runningInJournal(jsonWorkflows(appData), root, path)).toBe(false)
})

it('behandelt ein unlesbares Laufjournal wie einen laufenden Lauf', () => {
  const { appData } = memoryAppData()
  const broken = { ...appData, read: vi.fn(() => ({ ok: false as const, reason: 'io' as const })) }
  expect(runningInJournal(jsonWorkflows(broken), root, path)).toBe(true)
})

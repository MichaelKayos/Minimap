import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, vi } from 'vitest'
import { defaultConfig } from '@src/shared/workflow/config'
import type { Ticket } from '@src/shared/workflow/model'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createWorkflowReader } from '@src/main/workflow/read'
import { createSerially, type BoardState, type BoardWrite } from '@src/main/workflow/board'

// Gemeinsamer Aufbau der Tests der Board-Schreiber (workflow*.test.ts).

const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}
/** Gedächtnis und Warteschlange des Boards, wie sie der Zusammenbau baut; für alle Fälle dieser Datei dieselben. */
export const readWorkflow = createWorkflowReader()
export const state: BoardState = { readWorkflow, serially: createSerially() }
export const config = defaultConfig(titles, 'P', 'F', 'B')

export let temp: string
export let environment: AbsolutePath

/** Das Bündel für die Schreiber; `overrides` ersetzt einzelne Teile (Konfiguration, Sprache). */
export const write = (overrides: Partial<BoardWrite> = {}): BoardWrite => ({
  state,
  files: environmentFiles,
  environmentPath: environment,
  config,
  language: 'de',
  ...overrides
})

export async function put(path: string, text: string): Promise<void> {
  await mkdir(join(environment, path, '..'), { recursive: true })
  await writeFile(join(environment, path), text)
}

export const ticketText = (status: string, extra = ''): string =>
  `# 01: Eins\n\n**What to build:** Etwas.\n\n**Status:** ${status}\n${extra}\n## Abnahmekriterien\n\n- [ ] a\n- [ ] b\n\n## Comments\n\nalt\n`

export async function ticketAt(path: string): Promise<Ticket> {
  const snapshot = await readWorkflow(environmentFiles, environment, '.scratch')
  return snapshot.tickets.find((ticket) => ticket.path === path)!
}

export let counter = 0

/** Ein eigener Ordner für die Datei, darin je Fall eine frische Umgebung. */
export function useWorkflowEnvironment(): void {
  beforeAll(async () => {
    temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-workflow-')))
  })
  afterAll(() => rm(temp, { recursive: true, force: true }))
  afterEach(() => {
    vi.restoreAllMocks()
  })
  beforeEach(async () => {
    environment = absolutePath(join(temp, `env-${++counter}`))
    await mkdir(join(environment, '.minimap'), { recursive: true })
  })
}

/**
 * Leistungsvertrag des Boards (workflow-board/54): zählt die Aufrufe am Port der
 * Dateien, misst keine Zeit. Das erste Lesen kostet je Ticket einen Aufruf; ein
 * erneutes Lesen nur so viele, wie sich geändert hat; ein Schreiben liest das
 * Board nicht noch einmal.
 */
import { absolutePath, entryPath } from '@src/shared/brands'
import { beforeEach, describe, expect, it } from 'vitest'
import { createWorkflowReader, type ReadWorkflow } from '@src/main/workflow/read'
import { createSerially } from '@src/main/workflow/board'
import { updateTicket } from '@src/main/workflow/write-ticket'
import { readBoard } from '@src/main/workflow/worktree-board'
import type { BoardWorktree } from '@src/shared/workflow/worktree-tickets'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import { defaultConfig } from '@src/shared/workflow/config'
import { memoryFiles } from '../../../fakes/memory-files'

/** Je Fall ein neuer Leser: Das Gedächtnis gehört zu ihm, nicht zum Modul (architecture/94). */
let readWorkflow: ReadWorkflow
beforeEach(() => {
  readWorkflow = createWorkflowReader()
})

const FEATURES = 8
const PER_FEATURE = 50
const TICKETS = FEATURES * PER_FEATURE

const config = defaultConfig(
  { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Nachprüfen', closed: 'Geschlossen' },
  'P',
  'F',
  'B'
)

const ticketText = (number: number, checked = false): string =>
  `# ${number}: Ticket\n\n**What to build:** Etwas.\n\n**Status:** ready-for-agent\n\n## Abnahmekriterien\n\n- [${checked ? 'x' : ' '}] a\n\n## Comments\n`

function board(): Record<string, string> {
  const entries: Record<string, string> = {}
  for (let feature = 1; feature <= FEATURES; feature++) {
    entries[`.scratch/f${feature}/spec.md`] = `---\ntitle: "Feature ${feature}"\n---\n# Feature ${feature}\n`
    for (let number = 1; number <= PER_FEATURE; number++) {
      const name = String(number).padStart(2, '0')
      entries[`.scratch/f${feature}/issues/${name}-ticket.md`] = ticketText(number)
    }
  }
  return entries
}

/** Der Port, dazu die Aufrufe je Methode seit dem letzten `reset`. */
function counted(entries: Record<string, string>): {
  files: EnvironmentFiles
  inner: ReturnType<typeof memoryFiles>
  calls: () => Record<string, number>
  total: () => number
  reset: () => void
} {
  const inner = memoryFiles(entries)
  let counts: Record<string, number> = {}
  const files = new Proxy(inner, {
    get(target, name, receiver) {
      const value: unknown = Reflect.get(target, name, receiver)
      if (typeof value !== 'function' || typeof name !== 'string') return value
      return (...args: unknown[]) => {
        counts[name] = (counts[name] ?? 0) + 1
        return (value as (...all: unknown[]) => unknown).apply(target, args)
      }
    }
  })
  return {
    files,
    inner,
    calls: () => ({ ...counts }),
    total: () => Object.values(counts).reduce((sum, count) => sum + count, 0),
    reset: () => {
      counts = {}
    }
  }
}

const first = entryPath('.scratch/f1/issues/01-ticket.md')

describe('Leistungsvertrag des Boards: Aufrufe am Port der Dateien', () => {
  it('erstes Lesen von 400 Tickets', async () => {
    const port = counted(board())
    const snapshot = await readWorkflow(port.files, absolutePath('/env'), '.scratch')
    expect(snapshot.tickets).toHaveLength(TICKETS)
    // Ein Lesen je Ticket und Spezifikation, dazu je Feature zwei Auflistungen.
    expect(port.total()).toBeLessThanOrEqual(TICKETS + FEATURES * 3 + 3)
  })

  it('erneutes Lesen nach einer Änderung an einem Ticket', async () => {
    const port = counted(board())
    await readWorkflow(port.files, absolutePath('/env'), '.scratch')
    port.reset()
    const same = await readWorkflow(port.files, absolutePath('/env'), '.scratch')
    expect(port.calls()['readText'] ?? 0).toBe(0)
    expect(same.tickets).toHaveLength(TICKETS)

    await port.inner.writeText(absolutePath('/env'), first, ticketText(1).replace('ready-for-agent', 'wontfix'), 'any')
    port.reset()
    const changed = await readWorkflow(port.files, absolutePath('/env'), '.scratch')
    expect(changed.tickets.find(({ path }) => path === first)?.status).toBe('wontfix')
    // Gelesen wird nur das geänderte Ticket; der Rest sind Auflistungen.
    expect(port.calls()['readText']).toBe(1)
    expect(port.total()).toBeLessThanOrEqual(FEATURES * 3 + 3 + 1)
  })

  it('ein Schreiben liest das Board nicht noch einmal', async () => {
    const port = counted({ ...board(), [first]: ticketText(1, true) })
    const read = await readWorkflow(port.files, absolutePath('/env'), '.scratch')
    port.reset()
    const hash = read.tickets.find(({ path }) => path === first)!.hash
    const result = await updateTicket(
      {
        state: { readWorkflow, serially: createSerially() },
        files: port.files,
        environmentPath: absolutePath('/env'),
        config,
        language: 'de'
      },
      first,
      hash,
      { kind: 'resolve' }
    )
    expect(result.kind).toBe('saved')
    // Aufrufe nur für die Auflistungen, nicht für die 400 Tickets.
    expect(port.calls()['readText'] ?? 0).toBeLessThanOrEqual(2)
    expect(port.total()).toBeLessThanOrEqual(FEATURES * 3 + 10)
  })

  it('erneutes Lesen mit drei aktiven Worktrees: nur Auflistungen, je Basisordner wie ohne (worktree-management/12)', async () => {
    // Im Speicher lesen Hauptordner und Worktrees dieselben Dateien; das Gedächtnis gilt je Basisordner.
    const port = counted(board())
    const worktrees: BoardWorktree[] = ['/wt/a', '/wt/b', '/wt/c'].map((path) => ({
      path,
      owner: { kind: 'none' },
      changed: [],
      committed: []
    }))
    const log = { error: () => undefined }
    await readBoard(readWorkflow, port.files, absolutePath('/env'), '.scratch', worktrees, log)
    port.reset()
    const same = await readBoard(readWorkflow, port.files, absolutePath('/env'), '.scratch', worktrees, log)
    expect(same.tickets).toHaveLength(TICKETS)
    expect(port.calls()['readText'] ?? 0).toBe(0)
    expect(port.total()).toBeLessThanOrEqual(4 * (FEATURES * 3 + 3))
  })
})

// sandbox-projekt/09: die Sandboxes in der Rückfrage beim Beenden, bis zum Beschluss.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { QuitChoice } from '@src/shared/contract/app'
import type { QuitSandbox, QuitSandboxAnswer } from '@src/shared/sandbox/quitting'
import type { Session } from '@src/shared/session'
import { mayQuit } from '@src/main/quit/quit'
import { session } from '@tests/unit/builders'
import { fakeSystemHost } from '../../fake-system-host'

const row: QuitSandbox = {
  id: 'abc234',
  name: 'Sandbox · A',
  changes: 1,
  worktrees: 0,
  sessions: 0,
  terminals: 0,
  stays: false
}

let order: string[]
let rows: QuitSandbox[]
let running: Session[]
let reply: { choice: QuitChoice; sandboxes?: QuitSandboxAnswer[] }
let placesChosen: boolean
let allowed: boolean

beforeEach(() => {
  order = []
  rows = [row]
  running = []
  reply = { choice: 'keep', sandboxes: [{ id: row.id, choice: 'remove' }] }
  placesChosen = true
  allowed = true
})

function ask() {
  const askQuit = vi.fn(async (_asked: object) => (order.push('frage'), reply))
  const sandboxes = {
    look: async () => (all: readonly Session[]) => ({ rows, outside: all.filter(({ cwd }) => cwd !== '/box') }),
    choosePlaces: vi.fn(async () => (order.push('orte'), placesChosen)),
    moveKept: vi.fn(async () => (order.push('verschieben'), true))
  }
  const decided = vi.fn()
  const result = mayQuit({
    openSessions: async () => running,
    runningShells: async () => 0,
    dialog: fakeSystemHost().dialog,
    windows: {
      environmentPages: () => [{ page: 'p' }],
      focusedPage: () => null,
      pages: () => [],
      setProgress: vi.fn()
    },
    log: { error: vi.fn() },
    leave: { askToLeave: async () => (order.push('dateien'), true), stillAllowed: () => allowed },
    quitQuestion: { askQuit },
    sandboxes,
    decided,
    listedNow: async (id: string) => (order.push(`stopp ${id}`), undefined),
    continuationOf: async () => undefined,
    terminals: { stopsSucceeded: async () => true }
  } as never)
  return { result, askQuit, sandboxes, decided }
}

describe('Beenden mit Sandbox-Projekten', () => {
  it('fragt erst die Dateien, dann einmal, dann die Orte und verschiebt zuletzt', async () => {
    const { result, decided, sandboxes } = ask()
    expect(await result).toBe(true)
    expect(order).toEqual(['dateien', 'frage', 'orte', 'verschieben'])
    expect(sandboxes.choosePlaces).toHaveBeenCalledWith(reply.sandboxes, null)
    expect(decided).toHaveBeenCalledOnce()
  })

  it('fragt nicht, wenn keine Zeile oder nur eine mit fremdem Schreiber da ist', async () => {
    rows = []
    expect(await ask().result).toBe(true)
    rows = [{ ...row, stays: true }]
    expect(await ask().result).toBe(true)
    expect(order).not.toContain('frage')
  })

  it('zeigt eine bleibende Sandbox, wenn aus anderem Grund gefragt wird', async () => {
    rows = [{ ...row, stays: true }]
    running = [session({ id: 'a', status: 'running', location: 'background', cwd: '/p' })]
    const { result, askQuit } = ask()
    await result
    expect(askQuit.mock.calls[0]![0]).toMatchObject({ running: 1, outside: 1, sandboxes: rows })
  })

  it('Abbrechen stoppt, wählt und verschiebt nichts', async () => {
    reply = { choice: 'cancel' }
    const { result, decided } = ask()
    expect(await result).toBe(false)
    expect(order).toEqual(['dateien', 'frage'])
    expect(decided).not.toHaveBeenCalled()
  })

  it('Abbrechen im Ordnerdialog bricht ab, bevor eine Session endet', async () => {
    running = [session({ id: 'a', status: 'running', location: 'background', cwd: '/p' })]
    Object.assign(reply, { choice: 'stop' })
    placesChosen = false
    expect(await ask().result).toBe(false)
    expect(order).toEqual(['dateien', 'frage', 'orte'])
  })

  it('beendet nur Sessions, über die keine Zeile entscheidet; nach der Frage des Systems alle', async () => {
    running = ['/p', '/box'].map((cwd, index) =>
      session({ id: `s${index}`, status: 'running', location: 'background', cwd })
    )
    Object.assign(reply, { choice: 'stop' })
    await ask().result
    expect(order).toEqual(['dateien', 'frage', 'orte', 'stopp s0', 'verschieben'])
    order = []
    reply = { choice: 'stop' }
    const native = ask()
    await native.result
    expect(order).toEqual(['dateien', 'frage', 'orte', 'stopp s0', 'stopp s1', 'verschieben'])
    expect(native.sandboxes.choosePlaces).toHaveBeenCalledWith(undefined, null)
  })

  it('verschiebt nichts, wenn ein Fenster seine Zustimmung inzwischen zurücknahm', async () => {
    allowed = false
    expect(await ask().result).toBe(false)
    expect(order).not.toContain('verschieben')
  })
})

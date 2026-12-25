/** Was der Zusammenbau der Sessions den Dateien des Servers `minimap` meldet (agenten-zugriff/29). */
import { beforeEach, expect, it, vi } from 'vitest'
import { wireSessions } from '@src/main/app/session-wiring'
import { createSessions, sessionActions } from '@src/main/sessions'
import { sid } from '@tests/fakes/session-id'

vi.mock('@src/main/sessions', () => ({
  createSessions: vi.fn(),
  sessionActions: vi.fn(() => ({})),
  sessionToolsWaker: () => async () => undefined
}))

const watched = { forgetLocation: vi.fn(), watchStatus: vi.fn() }

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(createSessions).mockReturnValue(watched as never)
})

function setup() {
  const files = {
    ...{ wake: vi.fn(async () => undefined), end: vi.fn(async () => undefined) },
    ...{ endGone: vi.fn(async () => undefined), moved: vi.fn() }
  }
  const terminals = { clearedTerminal: vi.fn() }
  const { sessions } = wireSessions(
    { terminals, worktrees: {} } as never,
    {} as never,
    { sessionServerFiles: files } as never
  )
  return { sessions, files, terminals }
}

it('nach jedem Beenden vergisst sie den Ort und prüft das Ende der Session', () => {
  const { sessions, files } = setup()
  sessions.forgetLocation(sid('a'))
  expect(watched.forgetLocation).toHaveBeenCalledExactlyOnceWith('a')
  expect(files.end).toHaveBeenCalledExactlyOnceWith('a')
  // Auch die Aktionen (Beenden, Löschen) gehen über denselben Weg.
  expect(vi.mocked(sessionActions).mock.calls[0]?.[0]).toBe(sessions)
})

it('geht ein Fenster auf, prüft sie, was ohne Fenster endete', () => {
  const { sessions, files } = setup()
  sessions.watchStatus()
  expect(watched.watchStatus).toHaveBeenCalledOnce()
  expect(files.endGone).toHaveBeenCalledOnce()
})

it('nach /clear zieht die Datei mit dem Terminal zur neuen Session', () => {
  const { files, terminals } = setup()
  vi.mocked(createSessions).mock.calls[0]?.[0].sessionCleared?.(sid('a'), sid('b'))
  expect(terminals.clearedTerminal).toHaveBeenCalledExactlyOnceWith('a', 'b')
  expect(files.moved).toHaveBeenCalledExactlyOnceWith('a', 'b')
})

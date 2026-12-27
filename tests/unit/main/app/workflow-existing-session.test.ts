import { describe, it, expect, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { fakePage } from '@tests/fakes/connection'
import { sid } from '@tests/fakes/session-id'
import type { Session } from '@src/shared/session'
import type { PromptRequest } from '@src/main/workflows'
import { createPromptPort } from '@src/main/app/workflow-session-delivery'

const environment = absolutePath('/a')
const tree = absolutePath('/worktree')
const sessionId = sid('abc')
const page = fakePage(1)
function setup() {
  const session: Session = {
    id: sessionId,
    title: 'Review',
    cwd: '/a',
    archived: false,
    lastActivity: 5,
    status: 'free',
    location: 'app'
  }
  const all = [session]
  const dialog = { message: vi.fn(async () => 1) }
  const signal = new AbortController()
  const scope = { alive: true }
  const request: PromptRequest = {
    environment,
    page,
    prompt: 'Lies README.md',
    target: 'selected:abc',
    readOnly: false,
    signal: signal.signal,
    reuse: { level: 'full', nodeId: 'task', runId: 'run', invocationId: 1 },
    stillAllowed: vi.fn(async () => true)
  }
  let text = ''
  const connection = {
    screen: async () => ({
      rows: ['─'.repeat(30), '❯ ' + text, '─'.repeat(30)].map((value) => ({ text: value, solid: value })),
      cursorRow: 1,
      cursorColumn: 2 + text.length
    }),
    write: vi.fn((data: string) => {
      text = data === '\r' ? '' : data.slice(6, -6)
      return true
    })
  }
  const terminals = {
    terminalOwner: () => page,
    beginPrompt: vi.fn(() => true),
    endPrompt: vi.fn(),
    isStopping: () => false,
    terminalForInput: () => connection
  }
  const list = {
    environmentSessions: async () => all,
    isHiddenSession: async () => false,
    listedAfresh: async () => ({ status: 'free' as const, location: 'background' as const }),
    schedulePush: vi.fn()
  }
  const resume = vi.fn(async () => ({ outcome: 'resumed' as const }))
  const port = createPromptPort({
    permitted: () => true,
    accepts: async () => true,
    autoHidden: async () => false,
    dialog,
    platform: 'posix',
    start: async () => ({ ok: true, sessionId }),
    resume,
    list,
    terminals,
    scopeOf: () => scope,
    project: () => environment
  })
  return {
    request,
    send: () => port.send(request),
    session,
    all,
    dialog,
    terminals,
    write: connection.write,
    signal,
    resume,
    scope
  }
}

describe('Einmalige native Freigabe zur Session-Wiederverwendung', () => {
  it.each(['named:Review', 'selected:abc'])(
    'bestätigt %s mit genauer Session, Ordner, Rechten und aufgelöstem Prompt',
    async (target) => {
      const { request, send, write, dialog, terminals } = setup()
      request.target = target
      expect(await send()).toEqual({ sessionId })
      expect(dialog.message).toHaveBeenCalledWith(
        page,
        expect.objectContaining({ cancelId: 0, defaultId: 0, detail: expect.stringContaining('Lies README.md') })
      )
      for (const part of ['abc', 'Review', '/a', 'Vollzugriff', 'task'])
        expect(JSON.stringify(dialog.message.mock.calls)).toContain(part)
      expect(write.mock.calls).toEqual([['\x1b[200~Lies README.md\x1b[201~'], ['\r']])
      expect(terminals.endPrompt).toHaveBeenCalledOnce()
      dialog.message.mockResolvedValueOnce(0)
      expect(await send()).toHaveProperty('reason')
      expect(dialog.message).toHaveBeenCalledTimes(2)
      expect(write).toHaveBeenCalledTimes(2)
    }
  )
  it('bindet die Zustimmung an den aktuellen Stand und sendet kein Enter nach einem Zielwechsel', async () => {
    const { session, send, write } = setup()
    const writeText = write.getMockImplementation()!
    write.mockImplementationOnce((text) => {
      session.title = 'Andere Session'
      return writeText(text)
    })
    expect(await send()).toEqual({ reason: 'unknown' })
    expect(write).toHaveBeenCalledTimes(1)
  })
  it('verlangt exakt den vorgesehenen Worktree in beiden Richtungen', async () => {
    const { session, send, dialog, request } = setup()
    request.cwd = tree
    expect(await send()).toHaveProperty('reason')
    session.cwd = tree
    session.worktree = tree
    request.cwd = undefined
    expect(await send()).toHaveProperty('reason')
    expect(dialog.message).not.toHaveBeenCalled()
    request.cwd = tree
    expect(await send()).toEqual({ sessionId })
  })
  it('fragt bei unbekanntem Ort und mehrdeutigem Namen gar nicht erst', async () => {
    const { session, send, request, all, dialog } = setup()
    session.location = undefined
    expect(await send()).toHaveProperty('reason')
    session.location = 'app'
    request.target = 'named:Review'
    all.push({ ...session, id: sid('other') })
    expect(await send()).toHaveProperty('reason')
    expect(dialog.message).not.toHaveBeenCalled()
  })
  it.each(['Name', 'Session', 'Ordner', 'Status', 'Fenster', 'Rechte', 'Abbruch'] as const)(
    'bleibt bei Änderung während der Nachfrage stehen: %s',
    async (change) => {
      const { session, send, dialog, all, write, terminals, signal, scope, request } = setup()
      dialog.message.mockImplementationOnce(async () => {
        if (change === 'Name') session.title = 'Anders'
        if (change === 'Session') all.length = 0
        if (change === 'Ordner') session.cwd = '/b'
        if (change === 'Status') session.status = 'running'
        if (change === 'Fenster') scope.alive = false
        if (change === 'Rechte') request.stillAllowed = async () => false
        if (change === 'Abbruch') signal.abort()
        return 1
      })
      expect(await send()).toHaveProperty('reason')
      expect(dialog.message).toHaveBeenCalledOnce()
      expect(write).not.toHaveBeenCalled()
      expect(terminals.endPrompt).toHaveBeenCalledOnce()
    }
  )
})

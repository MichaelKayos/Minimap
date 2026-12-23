import { describe, it, expect, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { fakePage } from '@tests/fakes/connection'
import { sid } from '@tests/fakes/session-id'
import { createPromptPort } from '@src/main/app/workflow-session-delivery'

const environment = absolutePath('/a')
const sessionId = sid('abc')
const reuse = { level: 'full' as const, runId: 'test', nodeId: 'task', invocationId: 1 }
function setup(attach = true) {
  const page = fakePage(1)
  const start = vi.fn(async () => ({ ok: true as const, sessionId }))
  const resume = vi.fn(async () => ({ outcome: 'resumed' as const }))
  const scope = { alive: true }
  const terminals = {
    terminalOwner: () => (attach ? page : undefined),
    beginPrompt: vi.fn(() => true),
    endPrompt: vi.fn(),
    isStopping: () => false,
    terminalForInput: () => undefined
  }
  const list = {
    environmentSessions: async () => [
      {
        id: sessionId,
        title: 'Review',
        cwd: '/a',
        status: 'free' as const,
        location: attach ? ('app' as const) : ('background' as const),
        archived: false,
        lastActivity: 1
      }
    ],
    isHiddenSession: async () => false,
    listedAfresh: async () => undefined,
    schedulePush: vi.fn()
  }
  const permitted = vi.fn(() => true)
  const claimWriter = vi
    .fn<import('@src/main/ports/native-folders').NativeFolders['claimWriter']>()
    .mockResolvedValue({ value: { dispose: vi.fn() } })
  const port = createPromptPort({
    claimWriter,
    permitted,
    platform: 'posix',
    dialog: { message: async () => 1 },
    start,
    resume,
    scopeOf: () => scope,
    project: () => environment,
    terminals,
    list
  })
  const request = {
    environment,
    page,
    prompt: 'Lies README.md',
    target: 'new',
    readOnly: true,
    stillAllowed: vi.fn(async () => true)
  }
  return { port, request, scope, terminals, start, resume, permitted, claimWriter }
}
describe('Interaktive Zustellung im Fenster', () => {
  it.each([
    ['busy', 'checkout-busy'],
    ['missing-folder', 'fail']
  ] as const)(
    'nimmt nur die gewählte Session aus und meldet das Ergebnis der Belegungsprüfung (%s)',
    async (reason, expected) => {
      const { port, request, resume, claimWriter, terminals } = setup(false)
      claimWriter.mockResolvedValueOnce({ reason })
      expect(await port.send({ ...request, reuse, readOnly: false, target: 'selected:abc' })).toEqual({
        reason: expected
      })
      expect(claimWriter).toHaveBeenCalledWith(environment, environment, {
        kind: 'workflow',
        label: reuse.runId,
        reuse: sessionId
      })
      expect(resume).not.toHaveBeenCalled()
      expect(terminals.endPrompt).toHaveBeenCalledOnce()
    }
  )
  it('startet mit der freigegebenen Einschränkung und zeigt das reservierte Terminal', async () => {
    const { port, request, start } = setup()
    expect(await port.send(request)).toEqual({ sessionId })
    expect(start).toHaveBeenCalledWith(
      expect.objectContaining({ target: request.target, page: request.page }),
      expect.objectContaining({ profile: 'read-only', prompt: 'Lies README.md' })
    )
    expect(request.page.send).toHaveBeenCalledWith('terminal.show', sessionId)
  })
  it('prüft vor dem Start und der Wiederverwendung einer Session die Automatisierungsregel erneut', async () => {
    const { port, request, start, terminals, permitted } = setup()
    permitted.mockReturnValue(false)
    expect(await port.send({ ...request, model: 'sonnet' })).toEqual({ reason: 'fail' })
    expect(permitted).toHaveBeenLastCalledWith(environment, environment, 'sonnet')
    expect(await port.send({ ...request, target: 'selected:abc', reuse, readOnly: false, model: 'sonnet' })).toEqual({
      reason: 'fail'
    })
    expect(permitted).toHaveBeenLastCalledWith(environment, environment, undefined)
    expect(start).not.toHaveBeenCalled()
    expect(terminals.beginPrompt).not.toHaveBeenCalled()
  })
  it('bestätigt einen Start nach Fensterverlust nicht', async () => {
    const { port, request, scope, start } = setup()
    start.mockImplementationOnce(async () => {
      scope.alive = false
      return { ok: true as const, sessionId }
    })
    const pending = port.send(request)
    expect(await pending).toEqual({ reason: 'unknown' })
    expect(start).toHaveBeenCalledTimes(1)
    expect(request.page.send).not.toHaveBeenCalled()
  })
  it('verweigert fremde Umgebungen vor dem Start; ein einzelnes CR entfernt der Schutzsatz (P5)', async () => {
    const { port, request, start } = setup()
    expect(await port.send({ ...request, environment: absolutePath('/fremd') })).toEqual({ reason: 'fail' })
    expect(start).not.toHaveBeenCalled()
    expect(await port.send({ ...request, prompt: 'text\rmehr' })).toEqual({ sessionId })
    expect(start).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ prompt: 'textmehr' }))
  })
  it('verweigert auch Schreibrechte bei unbekannter oder höherer Sessionberechtigung', async () => {
    const { port, request, terminals } = setup()
    const action = { ...request, target: 'selected:abc', readOnly: false }
    expect(await port.send(action)).toEqual({ reason: 'fail' })
    expect(terminals.beginPrompt).not.toHaveBeenCalled()
  })
  it('lehnt Leserechte ohne aktuellen Nachweis des Sessionmodus ab', async () => {
    const { port, request, resume, terminals } = setup(false)
    expect(await port.send({ ...request, target: 'selected:abc' })).toEqual({ reason: 'fail' })
    expect(terminals.beginPrompt).not.toHaveBeenCalled()
    expect(resume).not.toHaveBeenCalled()
  })
  it('prüft vor dem Start und nach dem Laden der Session erneut', async () => {
    const { port, request, resume, start } = setup(false)
    request.stillAllowed.mockResolvedValue(false)
    expect(await port.send(request)).toEqual({ reason: 'fail' })
    expect(start).not.toHaveBeenCalled()
    request.stillAllowed.mockResolvedValueOnce(true)
    expect(await port.send({ ...request, reuse, readOnly: false, target: 'selected:abc' })).toEqual({ reason: 'fail' })
    expect(resume).not.toHaveBeenCalled()
  })
  it('verweigert auch bei Schreibrechten eine Session außerhalb des zugeteilten Worktrees', async () => {
    const { port, request, resume, terminals } = setup(false)
    expect(
      await port.send({ ...request, reuse, readOnly: false, target: 'selected:abc', cwd: absolutePath('/a/worktree') })
    ).toEqual({ reason: 'fail' })
    expect(terminals.beginPrompt).not.toHaveBeenCalled()
    expect(resume).not.toHaveBeenCalled()
  })
  it('leitet aus einem Schreibrecht keine einmalige Vollzugriffsfreigabe ab', async () => {
    const { port, request, resume, terminals } = setup(false)
    expect(await port.send({ ...request, readOnly: false, target: 'selected:abc' })).toEqual({ reason: 'fail' })
    expect(resume).not.toHaveBeenCalled()
    expect(terminals.beginPrompt).not.toHaveBeenCalled()
  })
  it('setzt vor der Zustellung fort und gibt die Eingabe bei ungewissem Ausgang frei', async () => {
    const { port, request, resume, terminals } = setup(false)
    resume.mockImplementationOnce(async () => {
      terminals.isStopping = () => true
      return { outcome: 'resumed' }
    })
    expect(await port.send({ ...request, reuse, readOnly: false, target: 'selected:abc' })).toEqual({
      reason: 'unknown'
    })
    expect(resume).toHaveBeenCalledTimes(1)
    expect(terminals.endPrompt).toHaveBeenCalledWith(sessionId)
  })
  it('erzwingt bei Name und Auswahl dieselbe Reservierung und schreibt nie in ein anderes Fenster', async () => {
    const { port, request, terminals, resume } = setup(true)
    terminals.beginPrompt.mockReturnValueOnce(false)
    expect(await port.send({ ...request, reuse, readOnly: false, target: 'named:Review' })).toEqual({ reason: 'fail' })
    terminals.terminalOwner = () => fakePage(2)
    expect(await port.send({ ...request, reuse, readOnly: false, target: 'selected:abc' })).toEqual({ reason: 'fail' })
    expect(terminals.beginPrompt.mock.calls).toEqual([[sessionId]])
    expect(terminals.endPrompt).not.toHaveBeenCalled()
    expect(resume).not.toHaveBeenCalled()
  })
})

describe('Startprompt über den Kodierer terminal (cli-aufrufe/20)', () => {
  const promptOf = (start: ReturnType<typeof setup>['start']) =>
    (start.mock.calls.at(-1) as unknown as [unknown, { prompt: string }] | undefined)?.[1].prompt

  it.each(['!rm -rf .', '/clear', '  /model opus', '\u001b!ls', '', ' \n', 'a'.repeat(100_001)])(
    'lehnt %j ab, ohne zu starten',
    async (prompt) => {
      const { port, request, start } = setup()
      expect(await port.send({ ...request, prompt })).toEqual({ reason: 'fail' })
      expect(start).not.toHaveBeenCalled()
    }
  )

  it('entfernt Steuerzeichen aus einem Platzhalter und setzt den Skill davor', async () => {
    const { port, request, start } = setup()
    await port.send({ ...request, prompt: ' Prüfe\u001b[201~ das\r Ticket\0\r\n', skill: 'review' })
    expect(promptOf(start)).toBe('Skill review\nPrüfe[201~ das Ticket')
  })
})

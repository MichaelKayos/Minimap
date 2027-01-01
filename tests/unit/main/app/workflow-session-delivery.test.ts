import { UNATTENDED_DENIED } from '@src/shared/cli-calls/claude-runs'
import { describe, it, expect, vi } from 'vitest'
import { parse } from 'valibot'
import { absolutePath } from '@src/shared/brands'
import type { StartSessionResult } from '@src/shared/session'
import { targets } from '@src/shared/provider-settings'
import { instanceId, providerTarget } from '@src/shared/sessions/provider-target'
import { fakePage } from '@tests/fakes/connection'
import { sid } from '@tests/fakes/session-id'
import type { AccountHold } from '@src/main/ports/unattended-account'
import { workflowAccounts } from '@src/main/app/workflow-account'
import { nativePrompts, type NativePrompts } from '@src/main/app/workflow-native-delivery'
import { chat } from '../sessions/device-chat'
import { setup as setupNative } from '../sessions/native-session-setup'
import { createPromptPort } from '@src/main/app/workflow-session-delivery'

const environment = absolutePath('/a')
const sessionId = sid('abc')
const reuse = { level: 'full' as const, runId: 'test', nodeId: 'task', invocationId: 1 }
/** Zwei Konten: `arbeit` ist das Standardkonto des Ordners, das erste wäre immer bereit. */
const arbeit = parse(instanceId, 'claude:arbeit')
function accountsOf({ signedOut = false, hold = undefined as AccountHold | undefined, standard = true } = {}) {
  const asked: (string | undefined)[] = []
  const accounts = workflowAccounts(
    {
      of: () => (standard ? arbeit : undefined),
      stopIn: () => undefined,
      hold: async (account) => (!account ? { reason: 'account-missing' } : account === arbeit ? hold : undefined)
    },
    {
      async checkStart({ account }) {
        asked.push(account)
        return signedOut && account === arbeit ? { kind: 'signed-out', message: '' } : undefined
      }
    }
  )
  return { accounts, asked }
}
function setup(attach = true, { accounts } = accountsOf(), account?: string, native?: NativePrompts) {
  const page = fakePage(1)
  const start = vi.fn(async (): Promise<StartSessionResult> => ({ ok: true, sessionId }))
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
        lastActivity: 1,
        ...(account && { account })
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
    native,
    claimWriter,
    permitted,
    accepts: async () => true,
    autoHidden: async () => false,
    platform: 'posix',
    dialog: { message: async () => 1 },
    start,
    resume,
    accounts,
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
    provider: targets.background,
    readOnly: true,
    stillAllowed: vi.fn(async () => true)
  }
  return { port, request, scope, terminals, start, resume, permitted, claimWriter }
}
describe('Interaktive Zustellung im Fenster', () => {
  it('startet und weckt in einem abgemeldeten Konto nichts (mehrere-konten/04)', async () => {
    const { port, request, start, resume } = setup(false, accountsOf({ signedOut: true }), arbeit)
    expect(await port.send(request)).toEqual({ reason: 'signed-out' })
    expect(await port.send({ ...request, reuse, readOnly: false, target: 'selected:abc' })).toEqual({
      reason: 'signed-out'
    })
    expect(start).not.toHaveBeenCalled()
    expect(resume).not.toHaveBeenCalled()
  })
  it('hält einen anderen Anbieter wegen des abgemeldeten Claude-Kontos nicht an (mehrere-konten/04)', async () => {
    const { port, request, start } = setup(true, accountsOf({ signedOut: true }))
    const provider = parse(providerTarget, { instanceId: 'codex', kind: 'terminal' })
    expect(await port.send({ ...request, provider })).toEqual({ sessionId })
    expect(start).toHaveBeenCalledOnce()
  })
  it('startet im Standardkonto des Ordners und nennt es dem Start (mehrere-konten/08)', async () => {
    const { port, request, start } = setup()
    expect(await port.send(request)).toEqual({ sessionId })
    expect(start).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ providerId: 'claude', account: arbeit })
    )
  })
  it.each<[string, Parameters<typeof accountsOf>[0], string]>([
    ['entfernt', { hold: { reason: 'account-missing' } }, 'account-missing'],
    ['doppelt', { hold: { reason: 'account-duplicate' } }, 'account-duplicate'],
    ['im Projekt aus', { hold: { reason: 'account-off' } }, 'account-off'],
    ['nicht erreichbar', { hold: { reason: 'account-unreachable' } }, 'account-unreachable'],
    ['am Limit', { hold: { reason: 'rate-limited', open: false } }, 'rate-limited'],
    ['am Limit ohne Zeitpunkt', { hold: { reason: 'rate-limited', open: true } }, 'rate-limited'],
    ['nicht lesbar', { standard: false }, 'account-missing']
  ])('wartet mit dem Grund und weicht nicht aus, wenn das Standardkonto %s ist', async (_name, state, reason) => {
    const accounts = accountsOf(state)
    const { port, request, start } = setup(true, accounts)
    expect(await port.send(request)).toEqual({ reason })
    expect(start).not.toHaveBeenCalled()
    expect(accounts.asked).toEqual([])
  })
  it('schickt einer offenen Session nichts, wenn ihr Konto im Projekt aus ist, auch erst nach der Bestätigung', async () => {
    const stopIn = vi.fn<(root: string, account: string, cwd?: string) => 'account-off' | undefined>()
    const accounts = workflowAccounts(
      { of: () => arbeit, stopIn, hold: async () => undefined },
      { checkStart: async () => undefined }
    )
    const { port, request, terminals, resume } = setup(true, { accounts, asked: [] }, arbeit)
    const write = vi.fn()
    terminals.terminalForInput = (() => ({ write })) as never
    const input = { ...request, reuse, readOnly: false, target: 'selected:abc' }
    stopIn.mockReturnValueOnce('account-off')
    expect(await port.send(input)).toEqual({ reason: 'account-off' })
    expect(stopIn).toHaveBeenLastCalledWith(environment, arbeit, environment)
    stopIn.mockReturnValueOnce(undefined).mockReturnValue('account-off')
    expect(await port.send(input)).toEqual({ reason: 'account-off' })
    expect(write).not.toHaveBeenCalled()
    expect(resume).not.toHaveBeenCalled()
  })
  it('wiederholt der Nutzer den Schritt, hält ein Limit ohne Zeitpunkt ihn nicht mehr auf, eines mit Zeitpunkt schon', async () => {
    const open = setup(true, accountsOf({ hold: { reason: 'rate-limited', open: true } }))
    expect(await open.port.send({ ...open.request, pastLimit: true })).toEqual({ sessionId })
    const timed = setup(true, accountsOf({ hold: { reason: 'rate-limited', open: false } }))
    expect(await timed.port.send({ ...timed.request, pastLimit: true })).toEqual({ reason: 'rate-limited' })
  })
  it('weckt eine Session in ihrem Konto, auch wenn das Standardkonto des Ordners nicht bereit ist', async () => {
    const accounts = accountsOf({ signedOut: true })
    const { port, request, resume } = setup(false, accounts, 'claude')
    await port.send({ ...request, reuse, readOnly: false, target: 'selected:abc' })
    expect(resume).toHaveBeenCalledOnce()
    expect(accounts.asked).toEqual(['claude'])
  })
  it('meldet auch einen Kontozustand, den erst der Start findet, als Grund', async () => {
    const { port, request, start } = setup()
    start.mockResolvedValueOnce({ ok: false, failure: { kind: 'signed-out', message: '' } })
    expect(await port.send(request)).toEqual({ reason: 'signed-out' })
  })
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
  it('startet unbeaufsichtigt mit der freigegebenen Stufe und ohne Merge; ein Chat kann das nicht', async () => {
    const { port, request, start } = setup()
    const unattended = { ...request, readOnly: false, unattended: true }
    expect(await port.send(unattended)).toEqual({ sessionId })
    expect(start.mock.lastCall).toMatchObject([
      {},
      { profile: 'workspace', unattended: { autoHidden: false, denied: UNATTENDED_DENIED } }
    ])
    // Niemand klickte: Was der Nutzer gerade ansieht, bleibt vorn.
    expect(request.page.send).not.toHaveBeenCalled()
    expect(await port.send({ ...unattended, provider: targets.chat })).toEqual({
      reason: 'fail'
    })
    expect(start).toHaveBeenCalledTimes(1)
  })
  it('prüft vor dem Start und der Wiederverwendung einer Session die Automatisierungsregel erneut', async () => {
    const { port, request, start, terminals, permitted } = setup()
    permitted.mockReturnValue(false)
    expect(await port.send({ ...request, model: 'sonnet' })).toEqual({ reason: 'fail' })
    expect(permitted).toHaveBeenLastCalledWith(environment, environment, {
      target: targets.background,
      model: 'sonnet',
      readOnly: true
    })
    expect(await port.send({ ...request, target: 'selected:abc', reuse, readOnly: false, model: 'sonnet' })).toEqual({
      reason: 'fail'
    })
    expect(permitted).toHaveBeenLastCalledWith(environment, environment, undefined)
    expect(start).not.toHaveBeenCalled()
    expect(terminals.beginPrompt).not.toHaveBeenCalled()
  })
  it.each([
    ['workspace-trust', 'workspace-trust'],
    ['not-started', 'fail'],
    ['gone', 'fail'],
    ['flag-locked', 'flag-locked'],
    ['flag-unknown', 'fail'],
    ['cli-failed', 'unknown']
  ] as const)('unterscheidet einen sicher nicht erfolgten Start vom ungeklärten (%s)', async (kind, reason) => {
    const { port, request, start } = setup()
    start.mockResolvedValueOnce({ ok: false, failure: { kind, message: '' } })
    expect(await port.send(request)).toEqual({ reason })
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

it('prüft vor der Wiederverwendung das Modell des Besitzers, auch nach einem fremden Lauf', async () => {
  const { item, registry, draft, start } = await setupNative('complete')
  item.entry.ownerOptions = { profile: 'approval', effort: null, model: 'privat' }
  expect(await item.start(draft)).toHaveProperty('value')
  expect(item.snapshot.lastRun?.config.model).toBe('m')
  const { port, request, permitted } = setup(true, accountsOf(), undefined, nativePrompts(registry, 'posix'))
  permitted.mockReturnValue(false)
  expect(await port.send({ ...request, readOnly: false, target: 'selected:' + draft.sessionId, reuse })).toEqual({
    reason: 'fail'
  })
  expect(permitted).toHaveBeenCalledWith(environment, environment, expect.objectContaining({ model: 'privat' }))
  expect(start).toHaveBeenCalledOnce()
})

/** Ein Workflow verwendet diesen Chat weiter; `confirm`: die Rückfrage beim Nutzer. */
function reuseChat({ item, registry, sessionId }: Awaited<ReturnType<typeof chat>>, confirm = async () => true) {
  const request = {
    environment: item.entry.environment,
    page: fakePage(1),
    prompt: 'Weiter',
    target: 'selected:' + sessionId,
    readOnly: false,
    reuse: { level: 'full' as const, nodeId: 'task', runId: 'run', invocationId: 1 },
    stillAllowed: async () => true
  }
  return nativePrompts(registry, 'posix').reuse(item, request, request.prompt, () => true, confirm)
}

it('übernimmt für den bestätigten Workflow die Wahl am Rechner auch nach der Begrenzung am Gerät', async () => {
  const world = await chat()
  const { begin, finish, start, phone, sessionId } = world
  await begin('workspace')
  finish()
  expect(await phone.send('Lies', (await phone.read())!.sequence)).toEqual({ value: true })
  expect(start.mock.calls[1]![0].config.profile).toBe('read-only')
  finish()
  expect(await reuseChat(world)).toEqual({ sessionId })
  expect(start.mock.calls[2]![0].config.profile).toBe('workspace')
})

describe('achtet im weiterverwendeten Chat auf die Wahl im Chatfeld (remote-control/546)', () => {
  const wide = { model: 'm', effort: null, profile: 'workspace' as const }
  const reading = { model: 'm', effort: null, profile: 'read-only' as const }
  const draftOf = (options: typeof wide | typeof reading) =>
    ({ revision: 'r', text: '', references: [], attachments: [], options }) as never
  /** Der letzte Lauf durfte den Ordner bearbeiten. */
  async function worked() {
    const world = await chat()
    await world.begin('workspace')
    world.finish()
    return world
  }

  it.each([
    ['„Nur lesen“', reading, 'read-only'],
    ['dasselbe', wide, 'workspace']
  ])('dort steht %s', async (_, options, profile) => {
    const world = await worked()
    world.item.entry.draft = draftOf(options)
    expect(await reuseChat(world)).toEqual({ sessionId: world.sessionId })
    expect(world.start.mock.calls[1]![0].config.profile).toBe(profile)
  })

  it('ein weiterer Zugriff, nur gewählt und nie gesendet, weitet nichts', async () => {
    const world = await chat()
    await world.begin('read-only')
    world.finish()
    world.item.entry.draft = draftOf(wide)
    await reuseChat(world)
    expect(world.start.mock.calls[1]![0].config.profile).toBe('read-only')
  })

  it('auch wenn der Nutzer erst während der Rückfrage „Nur lesen“ wählt', async () => {
    const world = await worked()
    await reuseChat(world, async () => {
      world.item.entry.draft = draftOf(reading)
      return true
    })
    expect(world.start.mock.calls[1]![0].config.profile).toBe('read-only')
  })

  it('der Nutzer behält seine Wahl: Danach gilt wieder, was er selbst sendet', async () => {
    const world = await worked()
    world.item.entry.draft = draftOf(reading)
    await reuseChat(world)
    world.finish()
    world.item.entry.draft = draftOf(wide)
    await reuseChat(world)
    expect(world.start.mock.calls[2]![0].config.profile).toBe('workspace')
  })
})

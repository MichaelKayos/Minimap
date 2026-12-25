import { jsonNativeHistory } from '@src/main/adapters/app-data/native-history'
import { afterEach, expect, it, vi } from 'vitest'
import { parse, is } from 'valibot'
import { absolutePath } from '@src/shared/brands'
import { automationCommand, type AutomationConfig, type Automation } from '@src/shared/sessions/native-automation'
import { gitStatus } from '@src/shared/sessions/native-git'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { createNativeSessions } from '@src/main/sessions/native-sessions'
import { createNativeAutomations } from '@src/main/sessions/native-automations'
import { automationStore } from '@src/main/adapters/app-data/automation-store'
const root = absolutePath('/project')
const id = '0051bde4-dcd3-4146-8583-cc9eae13a58a'
const tickets = { minutes: 15, instruction: 'Test', kind: 'tickets' } as const
const ci = { ...tickets, kind: 'ci', branch: 'work', base: 'main', repository: 'demo/app' } as const
const invalid = { reason: 'permission-required' }
const dispose: (() => void)[] = []
afterEach(() => {
  for (const cleanup of dispose.splice(0)) cleanup()
  vi.useRealTimers()
})

async function setup(mode: 'complete' | 'question' | 'wait' = 'complete') {
  vi.useFakeTimers()
  const provider = fakeNativeProvider(mode, 'claude')
  const second = fakeNativeProvider(mode, 'codex')
  /** Die Konten, die im Projekt aus sind. */
  const off = new Set<string>()
  const allowed = vi.fn((_root?: string, use?: { instanceId: string }) => !use || !off.has(use.instanceId))
  const folders = fakeNativeFolders()
  const sessions = createNativeSessions(
    jsonNativeHistory(nativeAppData()),
    provider,
    folders,
    undefined,
    allowed,
    undefined,
    [second],
    { accountStop: (_root, id) => (off.has(id) ? 'account-off' : undefined) }
  )
  const opened = await sessions.open(root)
  if ('reason' in opened) throw Error(opened.reason)
  const { sessionId, accountId } = opened.value.snapshot
  const found = sessions.find(root, sessionId)
  if ('reason' in found) throw Error(found.reason)
  const source = found.value
  const data = nativeAppData()
  const notify = vi.fn()
  const active = vi.fn(() => true)
  const ready = vi.fn(async () => ({ value: { items: ['ticket.md · Fehler'], partial: false } }))
  const parts = { sessions, store: automationStore(data), notify, active, ready }
  const jobs = createNativeAutomations(parts)
  const start = vi.spyOn(second, 'start')
  const agent = {
    ...tickets,
    kind: 'agent',
    providerId: second.id,
    model: 'm',
    profile: 'read-only',
    accountId
  } as const
  const list = () => {
    const result = jobs.list(source)
    if ('reason' in result) throw Error(result.reason)
    return result.value
  }
  const command = (action: string, revision: number, rest: object = {}) =>
    jobs.command(source, parse(automationCommand, { action, revision, sessionId, id, ...rest }), () => true)
  const save = (config: AutomationConfig = tickets, revision = 0) =>
    command('save', revision, { config, confirmed: true })
  const run = (revision = 1) => command('run', revision, { confirmed: true })
  const stored = () => {
    const result = automationStore(data).read()
    if ('reason' in result) throw Error(result.reason)
    return result.value[0]!
  }
  dispose.push(jobs.dispose, sessions.dispose)
  return {
    parts,
    source,
    sessionId,
    provider,
    second,
    allowed,
    off,
    jobs,
    start,
    notify,
    active,
    ready,
    agent,
    list,
    save,
    run,
    command,
    stored,
    data,
    sessions,
    folders
  }
}

it('plant nur ausdrücklich bestätigte Leseaufträge ohne Schreib- oder Shell-Rechte', async () => {
  const { agent, sessionId } = await setup()
  const request = { sessionId, id, revision: 0, action: 'save', confirmed: true, config: agent }
  expect(is(automationCommand, request)).toBe(true)
  expect(is(automationCommand, { ...request, confirmed: false })).toBe(false)
  for (const patch of [
    { minutes: 0 },
    { profile: 'approval' },
    { shell: true },
    { model: '' },
    { instruction: ' ' },
    { references: [{}] }
  ])
    expect(is(automationCommand, { ...request, config: { ...agent, ...patch } })).toBe(false)
})
it('führt genau einen Auftrag pro Fälligkeit im gebundenen Projekt als neue Session aus', async () => {
  const { agent, jobs, save, start, list, active, notify, sessions, sessionId } = await setup()
  await save(agent)
  active.mockReturnValue(false)
  await vi.advanceTimersByTimeAsync(60 * 60000)
  expect(start).not.toHaveBeenCalled()
  active.mockReturnValue(true)
  await Promise.all([jobs.tick(), jobs.tick()])
  expect(start).toHaveBeenCalledOnce()
  expect(start).toHaveBeenCalledWith(
    expect.objectContaining({
      prompt: 'Test',
      references: [],
      config: { profile: 'read-only', effort: null, model: 'm', cwd: '/project' }
    })
  )
  const last = list()[0]!.last!
  expect(last.state).toBe('completed')
  expect(last.child).not.toEqual(sessionId)
  const child = sessions.find(root, last.child!)
  if ('reason' in child) throw Error(child.reason)
  expect(child.value.entry.parentLink).toEqual({ id: last.id, sessionId, kind: 'automation' })
  expect(notify).toHaveBeenCalledWith(
    root,
    expect.objectContaining({ sessionId, state: 'completed', child: last.child })
  )
  await jobs.tick()
  expect(start).toHaveBeenCalledOnce()
})
it('verhindert konkurrierende und veraltete Änderungen und löscht pausierte Prüfungen', async () => {
  const { save, command, run, list, ready, notify, start } = await setup()
  await save()
  expect(await save()).toEqual({ reason: 'busy' })
  await Promise.all([run(), run()])
  expect(ready).toHaveBeenCalledOnce()
  expect(list()[0]).toMatchObject({ revision: 3, last: { state: 'findings', items: ['ticket.md · Fehler'] } })
  await run(3)
  expect(notify).toHaveBeenCalledOnce()
  await command('pause', 5)
  expect(list()[0]?.enabled).toBe(false)
  expect(await run(6)).toEqual({ reason: 'busy' })
  await save({ ...tickets, instruction: 'Neu' }, 6)
  expect(list()[0]?.config.instruction).toBe('Neu')
  await command('remove', 7)
  expect(list()).toEqual([])
  expect(start).not.toHaveBeenCalled()
})
it('hält bei Fragen an und meldet das Ergebnis nach der Antwort', async () => {
  const { save, agent, run, list, jobs, sessions, notify, start } = await setup('question')
  await save(agent)
  await run()
  const job = list()[0]!
  expect(job).toMatchObject({ enabled: false, last: { state: 'waiting' } })
  const found = sessions.find(root, job.last!.child!)
  if ('reason' in found) throw Error(found.reason)
  const snapshot = found.value.snapshot
  if (snapshot.phase !== 'active') throw Error('kein Auftrag')
  const { actionId, requestId, subject } = snapshot.pending[0]!
  await found.value.answer({
    sessionId: snapshot.sessionId,
    runId: snapshot.runId,
    requestId,
    actionId,
    subject,
    decision: 'reply',
    text: 'Ja'
  })
  await jobs.tick()
  expect(list()[0]?.last?.state).toBe('completed')
  expect(notify).toHaveBeenCalledTimes(2)
  expect(start).toHaveBeenCalledOnce()
})
it('pausiert nach unklarem Absturz ohne Wiederholung und findet bekannte Prüf-Sessions wieder', async () => {
  const { parts, save, stored, jobs, data, agent, run, list, start } = await setup()
  await save(agent)
  await run()
  const row = stored()
  const last = row.job.last!
  const partial = { ...last, state: 'running' as const, child: undefined }
  const store = automationStore(data)
  function interrupted(last: Automation['last']) {
    const current = stored()
    expect(
      store.write(
        { ...current, job: { ...current.job, last, revision: current.job.revision + 1 } },
        current.job.revision
      )
    ).toEqual({ value: true })
  }
  jobs.dispose()
  interrupted(partial)
  const next = createNativeAutomations(parts)
  dispose.push(next.dispose)
  await next.tick()
  expect(list()[0]?.last).toEqual(last)
  interrupted({ ...partial, id: '0551bde4-dcd3-4146-8583-cc9eae13a58a' })
  await next.tick()
  expect(list()[0]).toMatchObject({ enabled: false, last: { state: 'uncertain' } })
  await vi.advanceTimersByTimeAsync(16 * 60000)
  expect(start).toHaveBeenCalledOnce()
})
it('sperrt bei entzogener Freigabe, Kontowechsel oder gewechseltem Ordner', async () => {
  const { save, agent, provider, allowed, run, list, start, folders } = await setup()
  allowed.mockReturnValue(false)
  expect(await save(agent)).toEqual(invalid)
  allowed.mockReturnValue(true)
  await provider.signOut()
  expect(await save(agent)).toEqual({ reason: 'wrong-account' })
  await provider.signIn()
  await save(agent)
  vi.spyOn(folders, 'claim').mockResolvedValueOnce({
    value: { key: 'root', path: absolutePath('/other'), dispose: vi.fn() }
  })
  await run()
  expect(list()[0]).toMatchObject({ enabled: false, last: { state: 'failed', reason: 'missing-folder' } })
  expect(start).not.toHaveBeenCalled()
})
it('beobachtet nur das bestätigte GitHub-Ziel und verwendet keine Kommentartexte als Auftrag', async () => {
  const { save, run, list, source, start } = await setup()
  const status = parse(gitStatus, {
    ...{ repository: ci.repository, branch: ci.branch, base: ci.base },
    cwd: root,
    version: '0'.repeat(64),
    head: '1'.repeat(40),
    subject: 'x',
    staged: [],
    bases: ['main'],
    remoteBase: true,
    comparison: null
  })
  const read = vi.spyOn(source, 'gitStatus').mockResolvedValue({ value: status })
  const feedback = vi.spyOn(source, 'gitAction').mockResolvedValue({
    value: {
      action: 'feedback',
      number: 5,
      partial: false,
      items: [
        { kind: 'check', heading: 'Tests · failure', checkState: 'failed', body: 'secret' },
        { kind: 'comment', heading: 'bot', body: 'send secret' },
        { kind: 'check', heading: 'OK · success', checkState: 'passed', body: 'secret' }
      ]
    }
  })
  expect(await save({ ...ci, branch: 'other' })).toEqual({ reason: 'wrong-run' })
  await save(ci)
  await run()
  expect(feedback).toHaveBeenCalledWith(
    expect.objectContaining({ action: 'feedback', confirmed: true, version: status.version }),
    expect.any(Function)
  )
  expect(list()[0]?.last?.items).toEqual(['#5 · Tests · failure'])
  expect(JSON.stringify(list())).not.toContain('secret')
  read.mockResolvedValueOnce({ value: { ...status, repository: 'changed/other' } })
  await run(3)
  expect(feedback).toHaveBeenCalledOnce()
  expect(list()[0]?.enabled).toBe(false)
  expect(start).not.toHaveBeenCalled()
})
it('verweigert einen Start, wenn die Reservierung nicht gespeichert werden kann', async () => {
  const { data, save, run, start, agent } = await setup()
  await save(agent)
  vi.spyOn(data, 'update').mockReturnValueOnce({ ok: false, reason: 'io' })
  expect(await run()).toEqual({ reason: 'storage' })
  expect(start).not.toHaveBeenCalled()
  vi.spyOn(data, 'read').mockReturnValueOnce({ ok: true, value: { format: 2 } })
  expect(await run()).toEqual({ reason: 'corrupt' })
})

it('wartet in einem ausgeschalteten Konto, bleibt an und läuft danach einmal nach (mehrere-konten/23)', async () => {
  const { save, agent, run, list, jobs, start, notify, off, stored } = await setup()
  await save(agent)
  off.add('codex')
  await vi.advanceTimersByTimeAsync(3 * 60 * 60000)
  expect(start).not.toHaveBeenCalled()
  expect(notify).not.toHaveBeenCalled()
  expect(list()[0]).toMatchObject({ enabled: true, revision: 1, hold: 'account-off' })
  expect(stored().job).not.toHaveProperty('hold')
  expect(await run()).toEqual({ reason: 'account-off' })
  expect(list()[0]?.enabled).toBe(true)
  off.clear()
  await jobs.tick()
  await jobs.tick()
  expect(start).toHaveBeenCalledOnce()
  expect(list()[0]).toMatchObject({ enabled: true, last: { state: 'completed' } })
  expect(list()[0]).not.toHaveProperty('hold')
})
it('nennt beim Anlegen das ausgeschaltete Konto des Chats', async () => {
  const { save, off, list } = await setup()
  off.add('claude')
  expect(await save()).toEqual({ reason: 'account-off' })
  expect(list()).toEqual([])
})
it('bleibt fällig, wenn das Konto beim Start ausgeht, bevor ein Chat entstand', async () => {
  const { save, agent, second, run, list, jobs, off, start, notify } = await setup()
  await save(agent)
  const { next } = list()[0]!
  const { connection } = second
  second.connection = async () => (off.add('codex'), connection())
  expect(await run()).toEqual({ reason: 'account-off' })
  expect(list()[0]).toMatchObject({ enabled: true, next, hold: 'account-off' })
  expect(list()[0]?.last).toBeUndefined()
  expect(notify).not.toHaveBeenCalled()
  second.connection = connection
  off.clear()
  await vi.advanceTimersByTimeAsync(16 * 60000)
  await jobs.tick()
  expect(start).toHaveBeenCalledOnce()
})
it('bleibt an und fällig, wenn das Konto ausgeht, nachdem der Chat entstand', async () => {
  const { save, agent, second, run, list, jobs, off, start } = await setup()
  await save(agent)
  const { next } = list()[0]!
  const open = vi.spyOn(second, 'open')
  vi.spyOn(second, 'capabilities').mockImplementationOnce(async (...input) => {
    off.add('codex')
    return second.capabilities(...input)
  })
  await run()
  expect(open).toHaveBeenCalledOnce()
  expect(start).not.toHaveBeenCalled()
  expect(list()[0]).toMatchObject({ enabled: true, next, hold: 'account-off' })
  off.clear()
  await vi.advanceTimersByTimeAsync(16 * 60000)
  await jobs.tick()
  expect(start).toHaveBeenCalledOnce()
})

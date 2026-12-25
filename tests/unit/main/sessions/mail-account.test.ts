/** Nachrichten und Team, wenn ein Konto im Projekt aus ist (mehrere-konten/23, D26). */
import { randomUUID } from 'node:crypto'
import { parse } from 'valibot'
import { afterEach, expect, it, vi } from 'vitest'
import { createNativeMail } from '@src/main/sessions/native-mail'
import { createNativeTeam } from '@src/main/sessions/native-team'
import type { NativeConversation } from '@src/main/sessions/native-conversation'
import type { MailToolHandler } from '@src/main/ports/native-agent-provider'
import { createSessionOwnership } from '@src/main/providers'
import { absolutePath } from '@src/shared/brands'
import { mailCommand } from '@src/shared/sessions/native-mail'
import { teamLaunch } from '@src/shared/sessions/native-team'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { nativeAppData, testSessions } from '@tests/fakes/native-app-data'

const root = absolutePath('/a')
const off = { reason: 'account-off' }
const cleanups: (() => void)[] = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  vi.useRealTimers()
})

/** Ein Chat in `claude`, einer in `codex`; `stopped` nennt die Konten, die im Projekt aus sind. */
async function setup() {
  vi.useFakeTimers()
  const stopped = new Set<string>()
  const from = fakeNativeProvider('wait', 'claude')
  const to = fakeNativeProvider('complete', 'codex')
  let tool: MailToolHandler | undefined
  from.bindMail = (handler) => {
    tool = handler
    return { dispose: () => {} }
  }
  from.supportsMail = () => true
  const sessions = testSessions(
    nativeAppData(),
    from,
    fakeNativeFolders(),
    undefined,
    (_root, use) => !stopped.has(use.instanceId),
    createSessionOwnership(),
    [to],
    { accountStop: (_root, id) => (stopped.has(id) ? 'account-off' : undefined) }
  )
  const mail = createNativeMail(sessions, () => {})
  cleanups.push(mail.dispose, sessions.dispose)
  async function open(id?: typeof to.id): Promise<NativeConversation> {
    const opened = await sessions.open(root, undefined, id)
    if ('reason' in opened) throw Error(opened.reason)
    const found = sessions.find(root, opened.value.snapshot.sessionId)
    if ('reason' in found) throw Error(found.reason)
    return found.value
  }
  const source = await open()
  const target = await open(to.id)
  source.entry.mailTools = true
  const { sessionId } = source.snapshot
  const direct = { kind: 'session', sessionId: target.snapshot.sessionId }
  const act = (input: object) => mail.command(source, parse(mailCommand, { sessionId, ...input }), () => true)
  const send = (targets: object[] = [direct]) => act({ kind: 'send', id: randomUUID(), text: 'Hallo', targets })
  const voice = () => source.entry.mail![0]!.voices[0]!
  const retry = () => act({ kind: 'retry', id: source.entry.mail![0]!.id, messageId: voice().messageId })
  const settle = () => vi.advanceTimersByTimeAsync(500)
  const start = vi.spyOn(to, 'start')
  const invoke = (input: Parameters<MailToolHandler>[0]) => tool!(input)
  return { stopped, sessions, source, target, direct, sessionId, act, send, voice, retry, settle, start, to, invoke }
}

it('nennt beim Senden das ausgeschaltete Konto von Absender oder Empfänger', async () => {
  const { stopped, send, source } = await setup()
  stopped.add('codex')
  expect(await send()).toEqual(off)
  stopped.clear()
  stopped.add('claude')
  expect(await send()).toEqual(off)
  expect(source.entry.mail ?? []).toEqual([])
})

it('hält eine wartende Nachricht mit dem Grund an und sendet erst nach „Erneut“', async () => {
  const { stopped, send, voice, retry, settle, start } = await setup()
  await send()
  stopped.add('codex')
  await settle()
  expect(voice()).toMatchObject({ status: 'failed', reason: 'account-off' })
  stopped.clear()
  await settle()
  expect(start).not.toHaveBeenCalled()
  await retry()
  await settle()
  expect(start).toHaveBeenCalledOnce()
  expect(voice().status).toBe('answered')
})

it('hält sie auch hinter einem laufenden Auftrag des Empfängers an, selbst wenn das Konto vor dessen Ende wieder an ist', async () => {
  const { stopped, send, voice, settle, start, source, sessionId, target } = await setup()
  const running = vi.spyOn(target, 'running').mockReturnValue(true)
  await send()
  await settle()
  expect(voice().status).toBe('waiting')
  stopped.add('codex')
  // Jede Änderung einer Session stößt die Warteschlange an.
  const options = { profile: 'read-only' as const, effort: null, model: 'm' }
  void source.start({ commandId: 'eins', sessionId, prompt: 'Test', references: [], options }).catch(() => undefined)
  await settle()
  expect(voice()).toMatchObject({ status: 'failed', reason: 'account-off' })
  stopped.clear()
  running.mockRestore()
  await settle()
  expect(start).not.toHaveBeenCalled()
})

it('nennt den Grund auch für eine neue Untersession', async () => {
  const { stopped, send, voice, settle, to } = await setup()
  const open = vi.spyOn(to, 'open')
  const { accountId } = (await to.connection()) as { accountId: string }
  await send([{ kind: 'new', name: 'Neu', providerId: 'codex', accountId, folder: 'root', model: 'm' }])
  stopped.add('codex')
  await settle()
  expect(voice()).toMatchObject({ status: 'failed', reason: 'account-off' })
  expect(open).not.toHaveBeenCalled()
})

it('hält den Auftrag eines Agenten an, wenn sein Konto ausgeht, statt ihn zurückzuziehen', async () => {
  const { stopped, act, source, sessionId, target, direct, voice, retry, settle, start, invoke } = await setup()
  await act({ kind: 'grant', targets: [target.snapshot.sessionId], spawn: false })
  const options = { profile: 'read-only' as const, effort: null, model: 'm' }
  void source.start({ commandId: 'eins', sessionId, prompt: 'Test', references: [], options })
  await vi.advanceTimersByTimeAsync(0)
  if (source.snapshot.phase !== 'active') throw Error('Kein Auftrag')
  const call = { sessionId, runId: source.snapshot.runId, callId: 'a' }
  const action = parse(mailCommand, { kind: 'send', sessionId, id: randomUUID(), text: 'Bitte', targets: [direct] })
  expect(await invoke({ ...call, action: action as never })).toHaveProperty('value')
  stopped.add('claude')
  expect(await invoke({ ...call, action: { kind: 'list' } })).toEqual(off)
  await settle()
  expect(voice()).toMatchObject({ status: 'failed', reason: 'account-off' })
  stopped.clear()
  await retry()
  await settle()
  expect(start).toHaveBeenCalledOnce()
})

it('nennt im Team das ausgeschaltete Konto und startet keinen Chat', async () => {
  const { stopped, sessions, source, sessionId, to, start } = await setup()
  const team = createNativeTeam(sessions)
  const { accountId } = (await to.connection()) as { accountId: string }
  const input = parse(teamLaunch, {
    ...{ sessionId, id: 'eins', kind: 'task', goal: 'Prüfen', providerId: 'codex', accountId, folder: 'root' },
    options: { profile: 'read-only', effort: null, model: 'm' },
    confirmed: true
  })
  for (const id of ['codex', 'claude']) {
    stopped.clear()
    stopped.add(id)
    expect(await team.launch(source, input, () => true)).toEqual(off)
  }
  expect(start).not.toHaveBeenCalled()
  stopped.clear()
  expect(await team.launch(source, input, () => true)).toHaveProperty('value')
})

import { randomUUID } from 'node:crypto'
import { is, parse } from 'valibot'
import { mailCommand } from '@src/shared/sessions/native-mail'
import { nativeSessionId, providerId, accountId } from '@src/shared/sessions/native-values'
import { expect, it, vi, afterEach } from 'vitest'
import { native } from '@src/shared/contract/native'
import type { MailCommand, MailTarget } from '@src/shared/sessions/native-mail'
import type { MailToolHandler } from '@src/main/ports/native-agent-provider'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import type { PromptTextId } from '@src/shared/prompts/texts/ids'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { setup } from './native-harness'

afterEach(() => vi.useRealTimers())

it('gibt eine ungenutzte Zustellung samt Auswertung wieder frei, ohne den Entwurf an das Ziel zu senden', async () => {
  const { call, act, a, sessionId, source, target, tool, direct, state } = await scenario('wait', true)
  await act({ kind: 'grant', sessionId, targets: [target.sessionId], spawn: false })
  const turn = await call(native.start, source, a)
  if ('reason' in turn || turn.value.snapshot.phase !== 'active') throw Error('Kein Auftrag')
  const input = {
    sessionId,
    runId: turn.value.snapshot.runId,
    callId: 'eins',
    action: { kind: 'send' as const, text: 'Status', targets: [direct] }
  }
  await tool()(input)
  const accepted = await state()
  expect(accepted.grant?.remaining).toBe(8)
  const job = accepted.jobs[0]!
  const cancel = { kind: 'cancel' as const, sessionId, id: job.id, messageId: job.voices[0]!.messageId }
  await act(cancel)
  expect(await act(cancel)).toHaveProperty('reason')
  expect((await state()).grant?.remaining).toBe(10)
  expect((await state(target.sessionId)).jobs).toEqual([])
})

it('prüft Identität und Grenzen vor dem ersten Start, auch bei gleichen Titeln', async () => {
  const { call, act, a, sessionId, target, send, state, tick, provider } = await scenario()
  const start = vi.spyOn(provider, 'start')
  for (const id of [sessionId, target.sessionId]) await call(native.rename, { sessionId: id, name: 'QA' }, a)
  const input = send()
  expect(is(mailCommand, { ...input, actor: 'agent' })).toBe(false)
  expect(is(mailCommand, { ...input, targets: Array(11).fill(input.targets[0]) })).toBe(false)
  expect(is(mailCommand, { ...input, text: ' '.repeat(5) })).toBe(false)
  expect(is(mailCommand, { ...input, text: 'a'.repeat(4097) })).toBe(false)
  expect(await act(send([{ kind: 'session', sessionId: parse(nativeSessionId, randomUUID()) }]))).toHaveProperty(
    'reason'
  )
  await act(input)
  await tick()
  expect(start.mock.calls[0]?.[0].sessionId).toBe(target.sessionId)
  expect((await state()).jobs[0]?.voices[0]?.name).toBe('QA')
})

it('startet bei unbekanntem Ausgang nicht erneut und schützt einen falschen Kontowechsel', async () => {
  const { act, sessionId, send, state, tick, provider, claude } = await scenario()
  const start = vi.spyOn(provider, 'start').mockResolvedValueOnce({ reason: 'timeout' })
  const launch = vi.spyOn(claude, 'open')
  const input = send()
  await act(input)
  await act(send([{ ...child, accountId: parse(accountId, 'anderes') }]))
  await tick()
  const [one, two] = (await state()).jobs
  expect(one?.voices[0]?.status).toBe('unclear')
  expect(two?.voices[0]?.reason).toBe('wrong-account')
  expect(launch).not.toHaveBeenCalled()
  expect(await act({ kind: 'retry', sessionId, id: input.id, messageId: one!.voices[0]!.messageId })).toHaveProperty(
    'reason'
  )
  await act(input)
  await tick()
  expect(start).toHaveBeenCalledTimes(1)
})

it('blockiert den Rückweg als neuen Agentenauftrag innerhalb derselben laufenden Kette', async () => {
  const { call, act, send, sessionId, target, tick, tool, a } = await scenario('wait', true)
  await call(native.snapshot, target.sessionId, a)
  await act({ kind: 'grant', sessionId: target.sessionId, targets: [sessionId], spawn: false })
  await act(send())
  await tick()
  const current = await call(native.snapshot, target.sessionId, a)
  if ('reason' in current || current.value.snapshot.phase !== 'active') throw Error('Kein Auftrag')
  const input = {
    sessionId: target.sessionId,
    runId: current.value.snapshot.runId,
    callId: 'back',
    action: { kind: 'send' as const, text: 'Zurück', targets: [{ kind: 'session' as const, sessionId }] }
  }
  expect(await tool()(input)).toEqual({ reason: 'invalid-input' })
})

it('führt ein Agenten-Council nach dem Quellturn genau einmal fort und vererbt keine Rechte', async () => {
  let finishSource: ((text: string) => void) | undefined
  const provider = fakeNativeProvider('complete', 'fake', (turn, finish) => {
    if (turn.prompt === 'Test') finishSource = finish
    else finish('Ergebnis')
  })
  let invoke: MailToolHandler | undefined
  provider.bindMail = (fn) => {
    invoke = fn
    return {
      dispose() {
        invoke = undefined
      }
    }
  }
  provider.supportsMail = () => true
  const { call, open, a } = setup(
    'complete',
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    provider
  )
  const source = await open()
  const peer = await open()
  const { sessionId } = source
  await call(native.snapshot, sessionId, a)
  vi.useFakeTimers()
  const start = vi.spyOn(provider, 'start')
  await call(native.mailCommand, { kind: 'grant', sessionId, spawn: true, targets: [peer.sessionId] }, a)
  const result = await call(native.start, source, a)
  if ('reason' in result || result.value.snapshot.phase !== 'active') throw Error('Kein Lauf')
  const input = {
    sessionId,
    runId: result.value.snapshot.runId,
    callId: '1',
    action: {
      kind: 'send' as const,
      text: 'Freitag?',
      targets: [
        { kind: 'new' as const, name: 'QA', role: 'Prüfe die Tests' },
        { kind: 'session' as const, sessionId: peer.sessionId }
      ]
    }
  }
  expect(await invoke!(input)).toHaveProperty('value')
  await vi.advanceTimersByTimeAsync(500)
  const before = await call(native.mail, sessionId, a)
  if ('reason' in before) throw Error(before.reason)
  expect(before.value.grant).toMatchObject({ remaining: 7, starts: 2 })
  const job = before.value.jobs[0]!
  const id = job.voices[0]!.sessionId!
  expect(job.summaries[0]?.status).toBe('waiting')
  expect(start).toHaveBeenCalledTimes(3)
  expect(await invoke!({ ...input, action: { kind: 'status', id: job.id } })).toHaveProperty('value')
  expect(await invoke!({ ...input, sessionId: id })).toHaveProperty('reason')
  finishSource!('Abgeschlossen')
  await vi.advanceTimersByTimeAsync(500)
  expect(start).toHaveBeenCalledTimes(4)
  expect(start.mock.calls.at(-1)?.[0].prompt).toContain('Ergebnis')
  expect(await call(native.mail, sessionId, a)).toMatchObject({
    value: { jobs: [{ summaries: [{ status: 'answered' }] }] }
  })
  expect(await invoke!(input)).toEqual({ reason: 'wrong-run' })
})
const child = {
  kind: 'new',
  providerId: parse(providerId, 'claude'),
  accountId: parse(accountId, 'local'),
  model: 'm',
  folder: 'root',
  name: 'QA'
} as const
async function scenario(
  mode: 'complete' | 'wait' | 'question' = 'complete',
  tools = false,
  promptText?: Parameters<typeof setup>[10]
) {
  const provider = fakeNativeProvider(mode)
  let handler: MailToolHandler | undefined
  if (tools) {
    provider.supportsMail = () => true
    provider.bindMail = (fn) => {
      handler = fn
      return {
        dispose() {
          handler = undefined
        }
      }
    }
  }
  const test = setup(
    mode,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    provider,
    undefined,
    undefined,
    promptText
  )
  const { a, open, call } = test
  const source = await open()
  const target = await open()
  const { sessionId } = source
  await call(native.snapshot, sessionId, a)
  const direct = { kind: 'session' as const, sessionId: target.sessionId }
  const send = (targets: MailTarget[] = [direct]) => ({
    sessionId,
    id: randomUUID(),
    kind: 'send' as const,
    text: 'Freitag?',
    targets
  })
  const act = (input: MailCommand) => call(native.mailCommand, input, a)
  async function state(id = sessionId) {
    const result = await call(native.mail, id, a)
    if ('reason' in result) throw Error(result.reason)
    return result.value
  }
  const tick = () => vi.advanceTimersByTimeAsync(400)
  vi.useFakeTimers()
  return { ...test, source, target, sessionId, direct, send, act, state, tick, tool: () => handler! }
}
it('bindet Antwort und Beleg an genau einen Turn, auch nach Umbenennen und Neustart', async () => {
  const { send, act, state, tick, call, a, sessionId, target, data, provider } = await scenario()
  const start = vi.spyOn(provider, 'start')
  const input = send()
  expect(await act(input)).toHaveProperty('value')
  await call(native.rename, { sessionId: target.sessionId, name: 'Auch QA' }, a)
  await tick()
  expect((await state()).jobs[0]?.voices[0]).toMatchObject({ status: 'answered', answer: 'Hallo' })
  expect((await state(target.sessionId)).jobs[0]?.sessionId).toBe(sessionId)
  expect(await act(input)).toHaveProperty('value')
  expect(await act({ ...input, text: 'Anders' })).toEqual({ reason: 'invalid-input' })
  expect(start).toHaveBeenCalledTimes(1)
  expect(start.mock.calls[0]?.[0].config.profile).toBe('read-only')
  const next = setup('complete', data)
  expect(await next.call(native.mail, sessionId, next.a)).toMatchObject({ value: { jobs: [{ id: input.id }] } })
})
it('verweigert fremde Ordner, Beobachter, doppelte Ziele und Selbstversand', async () => {
  const { send, act, call, b, other, direct, sessionId, target } = await scenario()
  expect(await act(send([direct, direct]))).toHaveProperty('reason')
  expect(await act(send([{ kind: 'session', sessionId }]))).toHaveProperty('reason')
  expect(await call(native.mailCommand, send(), other)).toHaveProperty('reason')
  expect(await call(native.mailCommand, send(), b)).toHaveProperty('reason')
  await call(native.snapshot, target.sessionId, b)
  expect(await act(send())).toHaveProperty('reason')
})
it('wartet bei Rückfrage, lässt den Entwurf intakt und übernimmt keine fremde Antwort', async () => {
  const { send, act, state, tick, call, target, a, provider } = await scenario('question')
  const start = vi.spyOn(provider, 'start')
  const result = await call(native.start, target, a)
  if ('reason' in result || result.value.snapshot.phase !== 'active') throw Error('Kein Lauf')
  const { runId, pending } = result.value.snapshot
  await act(send())
  await tick()
  expect(start).toHaveBeenCalledTimes(1)
  expect((await state()).jobs[0]?.voices[0]?.status).toBe('waiting')
  const { actionId, requestId, subject } = pending[0]!
  await call(
    native.answer,
    { sessionId: target.sessionId, actionId, requestId, subject, runId, decision: 'reply', text: 'Ja' },
    a
  )
  await tick()
  expect(start).toHaveBeenCalledTimes(2)
  expect((await state()).jobs[0]?.voices[0]?.status).toBe('needs-you')
})
it('pausiert nach Neustart, zieht die wartende Nachricht ohne Start zurück', async () => {
  const { send, act, data, sessionId } = await scenario()
  const input = send()
  await act(input)
  const next = setup('complete', data)
  await next.call(native.snapshot, sessionId, next.a)
  const result = await next.call(native.mail, sessionId, next.a)
  if ('reason' in result) throw Error(result.reason)
  const part = result.value.jobs[0]!.voices[0]!
  expect(part.status).toBe('paused')
  const cancel = { kind: 'cancel' as const, sessionId, id: input.id, messageId: part.messageId }
  expect(await next.call(native.mailCommand, cancel, next.a)).toMatchObject({
    value: { jobs: [{ voices: [{ status: 'cancelled' }] }] }
  })
})
it('verknüpft zwei neue Sessions einzeln, begrenzt die Parallelität und trennt die Stimmen', async () => {
  const { send, act, tick, state, call, a, sessionId, claude } = await scenario('wait')
  const start = vi.spyOn(claude, 'start')
  await act(send([child, { ...child, name: 'Review' }, { ...child, name: 'Migration' }]))
  await tick()
  const voices = (await state()).jobs[0]!.voices
  expect(voices.map((v) => v.status)).toEqual(['running', 'running', 'waiting'])
  const id = voices[0]!.sessionId!
  expect((await state(id)).jobs[0]?.voices).toHaveLength(1)
  expect(await call(native.team, id, a)).toMatchObject({ value: { parent: sessionId } })
  await call(native.interrupt, { sessionId: id, runId: start.mock.calls[0]![0].runId }, a)
  await tick()
  expect(start).toHaveBeenCalledTimes(3)
  expect((await state()).jobs[0]?.voices[0]?.status).toBe('cancelled')
})
it('sichert den Zwischenstand und aktualisiert nach gezielter Wiederholung nur auf Wunsch', async () => {
  const { send, act, state, tick, sessionId, direct, claude, provider } = await scenario()
  const start = vi.spyOn(provider, 'start')
  vi.spyOn(claude, 'start').mockResolvedValueOnce({ reason: 'offline' })
  const input = send([direct, child])
  await act(input)
  await tick()
  const part = (await state()).jobs[0]!.voices[1]!
  expect(part.status).toBe('failed')
  const first = { kind: 'summarize' as const, version: 0, sessionId, id: input.id }
  await act(first)
  await tick()
  await act({ kind: 'retry', sessionId, id: input.id, messageId: part.messageId })
  await tick()
  expect((await state()).jobs[0]?.summaries.map((s) => s.included.length)).toEqual([1])
  expect(await act(first)).toHaveProperty('reason')
  await act({ ...first, version: 1 })
  await tick()
  expect((await state()).jobs[0]?.summaries.map((s) => s.included.length)).toEqual([1, 2])
  expect(start).toHaveBeenCalledTimes(3)
})
it('fasst mit dem Text aus dem Dienst der Prompttexte zusammen, nicht mit der Vorgabe', async () => {
  const promptText = (id: PromptTextId) => (id === 'mail.summary' ? 'Fasse knapp zusammen.' : catalogueTexts('de')(id))
  const { send, act, tick, sessionId, provider } = await scenario('complete', false, promptText)
  const start = vi.spyOn(provider, 'start')
  const input = send()
  await act(input)
  await tick()
  await act({ kind: 'summarize', version: 0, sessionId, id: input.id })
  await tick()
  expect(start.mock.calls.at(-1)?.[0].prompt).toMatch(/^Fasse knapp zusammen\.\n\{"question":"Freitag\?"/)
})
it('reserviert das Budget vor dem Start, schützt Lauf und Aufrufkennung und widerruft wartende Aufträge', async () => {
  const { call, act, a, sessionId, source, target, tool, direct, tick, state } = await scenario('wait', true)
  const result = await call(native.start, source, a)
  await call(native.start, target, a)
  if ('reason' in result || result.value.snapshot.phase !== 'active') throw Error('Kein Lauf')
  const input = {
    sessionId,
    runId: result.value.snapshot.runId,
    callId: '1',
    action: { kind: 'send' as const, text: 'Frage', targets: [direct] }
  }
  expect(await tool()(input)).toHaveProperty('reason')
  const grant = { kind: 'grant' as const, sessionId, targets: [target.sessionId], spawn: false }
  await act(grant)
  expect(await tool()({ ...input, action: { kind: 'list' } })).toHaveProperty('value')
  expect(
    await tool()({ ...input, action: { kind: 'send', text: 'Test', targets: [{ kind: 'new', name: 'QA' }] } })
  ).toHaveProperty('reason')
  const first = await tool()(input)
  expect(await tool()(input)).toEqual(first)
  const batch = await Promise.all(['2', '3', '4', '5', '6'].map((callId) => tool()({ ...input, callId })))
  expect(batch.filter((r) => 'reason' in r)).toEqual([{ reason: 'rate-limited' }])
  await tick()
  expect((await state()).grant?.remaining).toBe(0)
  await act({ kind: 'revoke', sessionId })
  expect((await state()).jobs.every((j) => j.voices[0]?.status === 'cancelled')).toBe(true)
  await act(grant)
  await vi.advanceTimersByTimeAsync(8 * 3600 * 1000)
  expect((await state()).grant).toBeUndefined()
})

it('schickt dem bedienenden Fenster den neuen Stand der Post, nicht nur „lies neu“ (architecture/135)', async () => {
  const { send, act, tick, call, a, sessionId } = await scenario()
  expect(await act(send())).toHaveProperty('value')
  await tick()
  const pushed = a.send.mock.calls
    .filter(([channel]) => channel === native.mailChanged.channel)
    .map(([, value]) => value)
  expect(pushed.length).toBeGreaterThan(0)
  // Derselbe Stand, den das Fenster mit `native.mail` läse.
  expect(pushed.at(-1)).toEqual({ sessionId, mail: await call(native.mail, sessionId, a) })
})

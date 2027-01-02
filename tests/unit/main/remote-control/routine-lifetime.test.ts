import * as v from 'valibot'
import { routineRow } from '@src/shared/remote/routines'
import { afterEach, expect, it, vi } from 'vitest'
import type { ProfileDocument } from '@src/main/ports/profile-document'
import { deferred } from '@tests/support/deferred'
import { config, root, first, setup } from './routine-fixture'

afterEach(() => vi.useRealTimers())
function memory() {
  let data: Record<string, unknown> | undefined
  const file: ProfileDocument = {
    read: () => ({ ok: true, value: data }),
    update(change) {
      data = JSON.parse(JSON.stringify(change(data)))
      return { ok: true }
    }
  }
  return file
}

it('merkt sich einen manuellen Start trotz Neustart und verlorener Antwort, ohne die Quittung an das Handy zu geben', async () => {
  const file = memory()
  const one = await setup(config, { file })
  const action = { kind: 'run', ...one.target } as const
  const request = crypto.randomUUID()
  const send = (fixture: typeof one) => fixture.service.order(root, action, () => true, 'phone', request)
  await send(one)
  await vi.advanceTimersByTimeAsync(1)
  expect(one.prompts).toHaveLength(1)
  one.service.dispose()
  const next = await setup(config, { file }, true)
  const reply = await send(next)
  expect(first(reply).runs).toHaveLength(1)
  expect(JSON.stringify(reply)).not.toContain(request)
  expect(next.prompts).toHaveLength(0)
  await next.service.order(root, action, () => true, 'phone', crypto.randomUUID())
  await vi.advanceTimersByTimeAsync(1)
  expect(next.prompts).toHaveLength(1)
  next.service.dispose()
})

it('beendet bei Entkopplung sofort und startet mit einem anderen Gerät erst nach erneutem Speichern', async () => {
  const file = memory()
  let paired = true
  let change = () => {}
  const detach = vi.fn()
  const devices = {
    list: () => [...(paired ? ['phone'] : []), 'second'].map((id) => ({ id, start: true, control: true })),
    onChange: (listener: () => void) => {
      change = listener
      return detach
    }
  }
  const answer = deferred<string>()
  let signal: AbortSignal | undefined
  const f = await setup(config, {
    file,
    devices,
    readRoutineReply: async (_turns, _input, stop) => {
      signal = stop
      return answer.promise
    }
  })
  f.ticket(root)
  await vi.advanceTimersByTimeAsync(1)
  expect(signal?.aborted).toBe(false)
  paired = false
  change()
  expect(signal?.aborted).toBe(true)
  answer.resolve('Late')
  await vi.advanceTimersByTimeAsync(1)
  expect(f.publish).not.toHaveBeenCalled()
  expect(await f.service.order(root, { kind: 'list' })).toEqual({ reason: 'unavailable' })
  f.service.dispose()
  expect(detach).toHaveBeenCalledOnce()
  const other = { ...devices, list: () => [{ id: 'second', control: true, start: true }] }
  const start = await setup(config, { file, devices: other }, true, 'second')
  start.ticket(root)
  expect(first(await start.service.order(root, { kind: 'list' })).suppressedAt).toBeUndefined()
  await vi.advanceTimersByTimeAsync(61000)
  start.ticket(root)
  await vi.advanceTimersByTimeAsync(1)
  expect(start.prompts).toHaveLength(0)
  const rows = await start.service.order(root, { kind: 'list' }, () => true, 'second')
  expect(first(rows).config.enabled).toBe(false)
  expect(first(rows).needsBinding).toBe(true)
  for (const kind of ['run', 'toggle'] as const) {
    expect(await start.service.order(root, { kind, ...start.target })).toEqual({ reason: 'rebind' })
  }
  expect(first(rows).runs[0]?.status).toBe('interrupted')
  await start.service.order(root, { kind: 'save', previous: start.target, config }, () => true, 'second')
  start.ticket(root)
  await vi.advanceTimersByTimeAsync(1)
  expect(start.prompts).toHaveLength(1)
  start.service.dispose()
})

it('begrenzt auch verzögerte eigene Ereignisse und behält die Grenze beim Neustart', async () => {
  const file = memory()
  const f = await setup(config, { file })
  for (let i = 0; i < 101; i++) {
    f.ticket(root)
    await vi.advanceTimersByTimeAsync(300)
  }
  expect(f.prompts).toHaveLength(1)
  f.service.dispose()
  const next = await setup(config, { file }, true)
  next.ticket(root)
  await vi.advanceTimersByTimeAsync(1)
  expect(next.prompts).toHaveLength(0)
  expect(first(await next.service.order(root, { kind: 'list' })).suppressedAt).toEqual(expect.any(Number))
  for (let i = 0; i < 11; i++) {
    await vi.advanceTimersByTimeAsync(61000)
    next.ticket(root)
    await vi.advanceTimersByTimeAsync(1)
  }
  expect(next.prompts).toHaveLength(9)
  await vi.advanceTimersByTimeAsync(3600000)
  next.ticket(root)
  await vi.advanceTimersByTimeAsync(1)
  expect(next.prompts).toHaveLength(10)
  next.service.dispose()
})

it('verbraucht den Tag auch bei zurückgestellter Uhr nur einmal', async () => {
  const f = await setup({ ...config, trigger: 'daily' })
  for (const day of [2, 1, 2, 3]) {
    vi.setSystemTime(new Date(2026, 1, day, 8, 59, 59))
    await vi.advanceTimersByTimeAsync(17000)
  }
  expect(f.prompts).toHaveLength(2)
  f.service.dispose()
})

it('widerruft auch den manuellen Start eines zweiten Geräts und behält die Bindung beim Umschalten', async () => {
  let second = true
  let change = () => {}
  const answer = deferred<string>()
  let signal: AbortSignal | undefined
  const f = await setup(config, {
    devices: {
      list: () => ['phone', ...(second ? ['second'] : [])].map((id) => ({ id, start: true, control: true })),
      onChange: (listener) => {
        change = listener
        return () => {}
      }
    },
    readRoutineReply: async (_turns, _input, stop) => {
      signal = stop
      return answer.promise
    }
  })
  await f.service.order(root, { kind: 'run', ...f.target }, () => true, 'second')
  await vi.advanceTimersByTimeAsync(1)
  expect(signal?.aborted).toBe(false)
  second = false
  change()
  expect(signal?.aborted).toBe(true)
  answer.resolve('Late')
  await vi.advanceTimersByTimeAsync(1)
  second = true
  const paused = first(await f.service.order(root, { kind: 'toggle', ...f.target }, () => true, 'second'))
  const enabled = first(
    await f.service.order(root, { kind: 'toggle', id: paused.id, revision: paused.revision }, () => true, 'second')
  )
  expect(enabled.config.enabled).toBe(true)
  second = false
  change()
  expect(first(await f.service.order(root, { kind: 'list' })).config.enabled).toBe(true)
  f.service.dispose()
})

it('gibt den Ordner bei blockiertem ersten Profilzugriff nach dem Zeitlimit frei', async () => {
  const dispose = vi.fn()
  const f = await setup(
    { ...config, agent: 'worker', capabilityProfile: 'workspace' },
    {
      folders: { claimWriter: async () => ({ value: { dispose } }) },
      agents: () => ({ read: () => new Promise(() => {}) })
    }
  )
  f.ticket(root)
  await vi.advanceTimersByTimeAsync(600001)
  expect(dispose).toHaveBeenCalledOnce()
  expect((await f.latest())?.status).toBe('interrupted')
  f.service.dispose()
})

it('sperrt einen alten Leser ohne Geräteschutz und hält die Bindung aus der Antwort heraus', async () => {
  const file = memory()
  const f = await setup(config, { file })
  const saved = file.read()
  if (!saved.ok) throw Error('Datei fehlt')
  const previous = v.object({ rows: v.array(routineRow) })
  expect(v.safeParse(previous, saved.value).success).toBe(false)
  const reply = await f.service.order(root, { kind: 'list' })
  expect(v.safeParse(previous, reply).success).toBe(true)
  expect(JSON.stringify(reply)).not.toContain('phone')
  f.service.dispose()
})

it('versucht den belegten Ordner nach Neustart später am selben Tag und nach Erfolg nicht erneut', async () => {
  const file = memory()
  const daily = { ...config, trigger: 'daily', capabilityProfile: 'workspace' } as const
  const folders = { claimWriter: async () => ({ reason: 'busy' }) as const }
  const f = await setup(daily, { file, folders })
  vi.setSystemTime(new Date(2026, 1, 1, 8, 59, 50))
  await vi.advanceTimersByTimeAsync(16000)
  expect((await f.latest())?.status).toBe('folder-busy')
  expect(f.prompts).toHaveLength(0)
  f.service.dispose()
  const next = await setup(daily, { file }, true)
  await vi.advanceTimersByTimeAsync(45000)
  expect(next.prompts).toHaveLength(0)
  await vi.advanceTimersByTimeAsync(120000)
  expect(next.prompts).toHaveLength(1)
  expect((await next.latest())?.status).toBe('done')
  next.service.dispose()
})

it('holt einen belegten Termin nach Mitternacht nicht nach und wiederholt keinen fehlenden Ordner', async () => {
  const file = memory()
  const daily = { ...config, trigger: 'daily', capabilityProfile: 'workspace' } as const
  const claimWriter = vi.fn(async () => ({ reason: 'missing-folder' }) as const)
  const f = await setup(daily, { file, folders: { claimWriter: async () => ({ reason: 'busy' }) } })
  vi.setSystemTime(new Date(2026, 1, 1, 8, 59, 50))
  await vi.advanceTimersByTimeAsync(16000)
  f.service.dispose()
  const next = await setup(daily, { file, folders: { claimWriter } }, true)
  vi.setSystemTime(new Date(2026, 1, 2, 0, 0))
  await vi.advanceTimersByTimeAsync(90000)
  expect(claimWriter).not.toHaveBeenCalled()
  vi.setSystemTime(new Date(2026, 1, 2, 8, 59, 50))
  await vi.advanceTimersByTimeAsync(140000)
  expect(claimWriter).toHaveBeenCalledOnce()
  expect((await next.latest())?.status).toBe('blocked')
  next.service.dispose()
})

it('behält den manuellen Versuch zwischen zwei täglichen Ordnerprüfungen im Protokoll', async () => {
  const f = await setup(
    { ...config, trigger: 'daily', capabilityProfile: 'workspace' },
    { folders: { claimWriter: async () => ({ reason: 'busy' }) } }
  )
  vi.setSystemTime(new Date(2026, 1, 1, 8, 59, 50))
  await vi.advanceTimersByTimeAsync(16000)
  await f.service.order(root, { kind: 'run', ...f.target })
  await vi.advanceTimersByTimeAsync(1)
  const manual = await f.latest()
  expect(manual?.source).toBe('manual')
  await vi.advanceTimersByTimeAsync(75000)
  const row = first(await f.service.order(root, { kind: 'list' }))
  expect(row.runs[0]?.source).toBe('daily')
  expect(row.runs[1]).toEqual(manual)
  f.service.dispose()
})

it('löst den Tagesversuch durch einen erfolgreichen manuellen Lauf auch nach einem Neustart ab', async () => {
  const file = memory()
  const daily = { ...config, trigger: 'daily', capabilityProfile: 'workspace' } as const
  const f = await setup(daily, { file, folders: { claimWriter: async () => ({ reason: 'busy' }) } })
  vi.setSystemTime(new Date(2026, 1, 1, 8, 59, 50))
  await vi.advanceTimersByTimeAsync(16000)
  expect((await f.latest())?.status).toBe('folder-busy')
  f.service.dispose()
  const free = await setup(daily, { file }, true)
  await free.service.order(root, { kind: 'run', ...free.target })
  await vi.advanceTimersByTimeAsync(1)
  expect(await free.latest()).toMatchObject({ source: 'manual', status: 'done' })
  free.service.dispose()
  const next = await setup(daily, { file }, true)
  await vi.advanceTimersByTimeAsync(180000)
  expect(next.prompts).toHaveLength(0)
  vi.setSystemTime(new Date(2026, 1, 2, 8, 59, 50))
  await vi.advanceTimersByTimeAsync(16000)
  expect(next.prompts).toHaveLength(1)
  next.service.dispose()
})

it('prüft einen dauerhaft belegten Ordner mit wachsendem Abstand und beginnt am Folgetag wieder bei einer Minute', async () => {
  const claimWriter = vi.fn(async () => ({ reason: 'busy' }) as const)
  const f = await setup({ ...config, trigger: 'daily', capabilityProfile: 'workspace' }, { folders: { claimWriter } })
  vi.setSystemTime(new Date(2026, 1, 1, 8, 59, 50))
  await vi.advanceTimersByTimeAsync(3600000)
  expect(claimWriter).toHaveBeenCalledTimes(7)
  claimWriter.mockClear()
  vi.setSystemTime(new Date(2026, 1, 2, 8, 59, 50))
  await vi.advanceTimersByTimeAsync(80000)
  expect(claimWriter).toHaveBeenCalledTimes(2)
  f.service.dispose()
})

it('meldet auch nach der ersten Minute ein während des Laufs verworfenes Ereignis', async () => {
  const answer = deferred<string>()
  const f = await setup(config, { readRoutineReply: () => answer.promise })
  f.ticket(root)
  await vi.advanceTimersByTimeAsync(75000)
  f.ticket(root)
  expect(first(await f.service.order(root, { kind: 'list' })).suppressedAt).toBe(Date.now())
  answer.resolve('Done')
  await vi.advanceTimersByTimeAsync(1)
  expect(f.publish).toHaveBeenCalledOnce()
  f.service.dispose()
})

it.each([false, true])(
  'wiederholt nach verlorenem Abschluss eines manuellen Laufs den Tagesauftrag nicht (Wiederherstellungsfehler %s)',
  async (failRecovery) => {
    const file = memory()
    const daily = { ...config, trigger: 'daily', capabilityProfile: 'workspace' } as const
    const f = await setup(daily, { file, folders: { claimWriter: async () => ({ reason: 'busy' }) } })
    vi.setSystemTime(new Date(2026, 1, 1, 8, 59, 50))
    await vi.advanceTimersByTimeAsync(16000)
    f.service.dispose()
    const free = await setup(daily, { file }, true)
    const write = file.update.bind(file)
    vi.spyOn(file, 'update').mockImplementationOnce(write).mockReturnValueOnce({ ok: false, reason: 'io' })
    await free.service.order(root, { kind: 'run', ...free.target })
    await vi.advanceTimersByTimeAsync(1)
    expect(free.prompts).toHaveLength(1)
    expect((await free.latest())?.status).toBe('storage')
    free.service.dispose()
    if (failRecovery) vi.mocked(file.update).mockReturnValueOnce({ ok: false, reason: 'io' })
    const next = await setup(daily, { file }, true)
    if (failRecovery) {
      expect(await next.service.order(root, { kind: 'run', ...next.target })).toEqual({ reason: 'storage' })
      expect((await next.latest())?.status).toBe('storage')
      // Ein anderer Start erzeugt im selben Takt zuerst eine Liste für das Handy.
      await next.service.order(root, {
        kind: 'save',
        config: { ...daily, name: 'Andere', time: '09:01', prompt: 'Other' }
      })
      file.update((data) => {
        const saved = v.parse(v.looseObject({ rows: v.array(v.unknown()) }), data)
        return { ...saved, rows: saved.rows.reverse() }
      })
    }
    await vi.advanceTimersByTimeAsync(120000)
    expect(next.prompts).toHaveLength(failRecovery ? 1 : 0)
    if (failRecovery) expect(next.prompts[0]).toContain('Other')
    next.service.dispose()
  }
)

it('lässt beim Schreibfehler am Folgetag die Wartezeit trotz eines zweiten Tagesstarts unverändert', async () => {
  const file = memory()
  const daily = { ...config, trigger: 'daily', capabilityProfile: 'workspace' } as const
  const f = await setup(daily, { file, folders: { claimWriter: async () => ({ reason: 'busy' }) } })
  vi.setSystemTime(new Date(2026, 1, 1, 8, 59, 50))
  await vi.advanceTimersByTimeAsync(80000)
  await f.service.order(root, { kind: 'save', config: { ...daily, name: 'Zweite' } })
  vi.spyOn(file, 'update').mockReturnValueOnce({ ok: false, reason: 'io' })
  vi.setSystemTime(new Date(2026, 1, 2, 8, 59, 50))
  await vi.advanceTimersByTimeAsync(16000)
  expect(file.read()).toMatchObject({
    ok: true,
    value: {
      rows: [
        { day: '2026-2-1', retryMinutes: 2 },
        { day: '2026-2-2', retryMinutes: 1 }
      ]
    }
  })
  f.service.dispose()
})

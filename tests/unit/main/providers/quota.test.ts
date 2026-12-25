import { afterEach, describe, it, expect, vi } from 'vitest'
import { createQuotaService } from '@src/main/providers/quota'
import { targets } from '@src/shared/provider-settings'
import { instanceId } from '@src/shared/sessions/provider-target'
import type { LimitReport, QuotaWindow } from '@src/shared/provider-quota'
import { parse } from 'valibot'

const claude = targets.background.instanceId
const codex = targets.chat.instanceId
const window = { used: 60, minutes: 300, resetsAt: null, reportedAt: 1000 }
it('startet vor dem ersten Chat, teilt laufende Abfragen und sperrt deaktivierte Anbieter', async () => {
  const read = vi.fn(async () => [window])
  const service = createQuotaService(
    [
      { id: claude, read },
      { id: codex, read }
    ],
    (id) => id !== claude,
    () => [claude, codex, codex],
    () => []
  )
  const start = service.start()
  expect(await service.ids()).toEqual([codex])
  expect(await service.read(codex, 'now')).toEqual({ instanceId: codex, source: 'account', windows: [window] })
  await start
  await service.read(claude, 'now')
  await service.read(codex, 'cached')
  expect(read).toHaveBeenCalledTimes(1)
  service.dispose()
})
it('hält die Modellgruppen der zusätzlich installierten CLI getrennt von Startzielen', async () => {
  const service = createQuotaService(
    [{ id: 'antigravity', installed: async () => true, read: async () => [window] }],
    () => true,
    () => [],
    () => []
  )
  const ids = await service.ids()
  expect(ids).toEqual(['antigravity'])
  expect((await service.read(ids[0]!, 'cached')).windows).toEqual([window])
  service.dispose()
})
it('lässt andere Anbieter bei einer hängenden Abfrage antworten und bricht beim Beenden ab', async () => {
  const service = createQuotaService(
    [
      { id: codex, read: () => new Promise(() => {}) },
      {
        id: claude,
        read: async () => {
          throw new Error()
        }
      }
    ],
    () => true,
    () => [codex, claude],
    () => [window]
  )
  const pending = service.read(codex, 'cached')
  expect((await service.read(claude, 'cached')).source).toBe('chat')
  service.dispose()
  expect((await pending).source).toBe('unavailable')
})
it('aktualisiert auf Wunsch und verwirft zurückgesetzte Zeitfenster', async () => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(1000)
  try {
    const read = vi.fn(async () => [{ ...window, resetsAt: 5000 }])
    const service = createQuotaService(
      [{ id: codex, read }],
      () => true,
      () => [codex],
      () => []
    )
    await service.start()
    clock.mockReturnValue(4000)
    await service.read(codex, 'now')
    expect(read).toHaveBeenCalledTimes(2)
    clock.mockReturnValue(5500)
    expect((await service.read(codex, 'cached')).windows).toEqual([])
    service.dispose()
  } finally {
    clock.mockRestore()
  }
})

describe('Je Konto (mehrere-konten/09)', () => {
  const work = parse(instanceId, 'claude:8d5f3b8e-6a3c-4f43-9d0b-0f6f8f5a1c11')
  const other = parse(instanceId, 'claude:8d5f3b8e-6a3c-4f43-9d0b-0f6f8f5a1c12')
  const now = 1_000_000
  const at = (used: number, resetsAt: number | null = null) => ({ used, minutes: 300, resetsAt, reportedAt: now })
  afterEach(() => void vi.useRealTimers())

  function setup(chat: () => QuotaWindow[] = () => []) {
    vi.useFakeTimers({ now })
    const targeted = [claude, codex, work]
    const first = vi.fn(async (): Promise<QuotaWindow[]> => [at(10)])
    const second = vi.fn(async (_signal: AbortSignal): Promise<QuotaWindow[]> => [at(90, now + 1000)])
    const service = createQuotaService(
      [{ id: claude, read: first }],
      () => true,
      () => targeted,
      chat
    )
    service.add({ id: work, read: second })
    return { service, first, second, targeted }
  }

  it('hält jedes Konto mit eigener Quelle und eigenem Zwischenspeicher, ohne Summe', async () => {
    const { service, first, second } = setup()
    await service.start()
    expect(await service.read(claude, 'cached')).toEqual({ instanceId: claude, source: 'account', windows: [at(10)] })
    expect((await service.read(work, 'cached')).windows).toEqual([at(90, now + 1000)])
    vi.setSystemTime(now + 3000)
    await service.read(work, 'now')
    expect([first.mock.calls.length, second.mock.calls.length]).toEqual([1, 2])
  })

  it('nennt die Konten beieinander in der Reihenfolge ihres Eintragens', async () => {
    const { service, targeted } = setup()
    targeted.push(other)
    expect(await service.ids()).toEqual([claude, work, other, codex])
  })

  it('startet die Konten nacheinander; ein scheiterndes hält das nächste nicht auf', async () => {
    const { service, first, second } = setup()
    let fail = (_error: Error) => {}
    first.mockReturnValue(new Promise((_resolve, reject) => (fail = reject)))
    const start = service.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(first).toHaveBeenCalledOnce()
    expect(second).not.toHaveBeenCalled()
    fail(new Error('kaputt'))
    await start
    expect((await service.read(work, 'cached')).source).toBe('account')
    expect((await service.read(claude, 'cached')).source).toBe('unavailable')
  })

  it('verwirft Stand und späte Antwort eines entfernten Kontos', async () => {
    let chats: QuotaWindow[] = []
    const { service, second, targeted } = setup(() => chats)
    let answer = (_windows: QuotaWindow[]) => {}
    second.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const pending = service.read(work, 'cached')
    await vi.advanceTimersByTimeAsync(0)
    // Auch eine letzte Chatmeldung seines Anbieters zählt nicht mehr.
    chats = [at(50)]
    service.remove(work)
    expect(second.mock.calls[0]?.[0].aborted).toBe(true)
    answer([at(100)])
    expect(await pending).toEqual({ instanceId: work, source: 'unavailable', windows: [] })
    chats = []
    targeted.pop()
    expect(service.lastWindows(work)).toEqual([])
    expect((await service.read(work, 'now')).source).toBe('unavailable')
    expect(second).toHaveBeenCalledOnce()
  })

  it('startet eine wartende Abfrage nach dem Entfernen nicht mehr', async () => {
    const { service, first, second } = setup()
    let answer = (_windows: QuotaWindow[]) => {}
    first.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const start = service.start()
    service.remove(work)
    answer([])
    await start
    expect(second).not.toHaveBeenCalled()
  })

  it('liest nach einem Turn nur dessen Konto und höchstens einmal je Minute', async () => {
    const { service, first, second } = setup()
    service.turnEnded(work)
    await vi.advanceTimersByTimeAsync(0)
    expect(second, 'vor dem Start, etwa ohne Fenster').not.toHaveBeenCalled()
    second.mockImplementation(async () => [at(90)])
    await service.start()
    await vi.advanceTimersByTimeAsync(59_000)
    service.turnEnded(work)
    await vi.advanceTimersByTimeAsync(0)
    expect(second).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1000)
    service.turnEnded(work)
    await vi.advanceTimersByTimeAsync(0)
    expect([first.mock.calls.length, second.mock.calls.length]).toEqual([1, 2])
  })

  it('behält das zuletzt gelesene resetsAt nach Ablauf und nach einer leeren Antwort', async () => {
    const { service, second } = setup()
    await service.read(work, 'cached')
    second.mockResolvedValue([])
    vi.setSystemTime(now + 5000)
    expect(await service.read(work, 'cached')).toEqual({ instanceId: work, source: 'unavailable', windows: [] })
    expect(second).toHaveBeenCalledTimes(2)
    expect(service.lastWindows(work)).toEqual([at(90, now + 1000)])
    expect(service.lastWindows(claude)).toEqual([])
  })

  it('nennt das Limit je Konto bis zum Zurücksetzen, auch wenn die nächste Abfrage scheitert', async () => {
    const { service, second } = setup()
    second.mockResolvedValueOnce([at(100, now + 9000)]).mockResolvedValue([])
    expect(await service.read(work, 'cached')).toMatchObject({ limit: { until: now + 9000 } })
    expect(await service.read(claude, 'cached')).not.toHaveProperty('limit')
    vi.setSystemTime(now + 3000)
    await service.read(work, 'now')
    expect(service.limitOf(work)).toEqual({ until: now + 9000 })
    vi.setSystemTime(now + 9000)
    expect(service.limitOf(work)).toBeUndefined()
  })

  it('merkt auch das Limit aus einer Chatmeldung, je Instanz', async () => {
    const report = { ...at(100, now + 9000), reportedAt: now + 1 }
    const { service } = setup()
    expect(service.limitOf(work)).toBeUndefined()
    const chats = createQuotaService(
      [],
      () => true,
      () => [claude, work],
      (id) => (id === work ? [report] : [])
    )
    expect(await chats.read(work, 'cached')).toMatchObject({ source: 'chat', limit: { until: now + 9000 } })
    expect(chats.limitOf(claude)).toBeUndefined()
  })

  it('zeigt die Fenster eines Chats mit eigener Anmeldung, rechnet sie aber nicht dem Konto der CLI zu (D18)', async () => {
    vi.useFakeTimers({ now })
    const full = at(100, now + 9000)
    const read = vi.fn(async (): Promise<QuotaWindow[]> => [])
    const service = createQuotaService(
      [{ id: codex, read }],
      () => true,
      () => [codex],
      () => [full],
      () => ({ limited: true, at: now }),
      (id) => id === codex
    )
    // Ohne Anmeldung der CLI zeigt die Statusleiste weiter, was der Chat meldete, aber nicht als Limit des Kontos.
    expect(await service.read(codex, 'cached')).toEqual({ instanceId: codex, source: 'chat', windows: [full] })
    expect(service.limitOf(codex)).toBeUndefined()
    expect(service.lastWindows(codex)).toEqual([])
    // Ein Wechsel der Anmeldung der CLI sagt nichts über den Chat.
    vi.setSystemTime(now + 5000)
    service.forget(codex)
    expect(await service.read(codex, 'now')).toMatchObject({ source: 'chat', windows: [full] })
    read.mockResolvedValue([at(20)])
    vi.setSystemTime(now + 8000)
    expect(await service.read(codex, 'now')).toEqual({ instanceId: codex, source: 'account', windows: [at(20)] })
  })

  it('verwirft nach einem Wechsel der Anmeldung Fenster, Limit und ältere Chatmeldungen (mehrere-konten/04)', async () => {
    const reports = [{ ...at(100, now + 9000), reportedAt: now }]
    const { service, second } = setup(() => reports)
    second.mockResolvedValueOnce([at(100, now + 9000)]).mockResolvedValue([])
    expect(await service.read(work, 'cached')).toMatchObject({ limit: { until: now + 9000 } })
    vi.setSystemTime(now + 1)
    service.forget(work)
    expect(service.limitOf(work)).toBeUndefined()
    expect(service.lastWindows(work)).toEqual([])
    expect(await service.read(work, 'cached')).toEqual({ instanceId: work, source: 'unavailable', windows: [] })
    reports.push({ ...at(20), reportedAt: now + 2 })
    expect(await service.read(work, 'cached')).toMatchObject({ source: 'chat', windows: [{ used: 20 }] })
  })
})

it('meldet jedes Lesen, damit der Kontozustand einem Limit folgt (mehrere-konten/06)', async () => {
  const full = { ...window, used: 100 }
  const service = createQuotaService(
    [{ id: claude, read: async () => [full] }],
    () => true,
    () => [claude],
    () => []
  )
  const limits: unknown[] = []
  service.onRead(() => limits.push(service.limitOf(claude)))
  await service.read(claude, 'cached')
  expect(limits).toEqual([{}])
  service.dispose()
})

describe('Limit aus den Meldungen der Turns (mehrere-konten/10)', () => {
  function setup(windows: QuotaWindow[] = []) {
    vi.useFakeTimers({ now: 1000 })
    const read = vi.fn(async () => windows)
    const chat: { limit?: LimitReport } = {}
    const service = createQuotaService(
      [{ id: claude, read }],
      () => true,
      () => [claude],
      () => [],
      () => chat.limit
    )
    return { service, read, chat }
  }
  afterEach(() => {
    vi.useRealTimers()
  })

  it('nimmt die jüngste Meldung aus Session und Turn und fragt nichts ab', () => {
    const { service, read, chat } = setup()
    const heard = vi.fn()
    const following = service.onRead(heard)
    service.note(claude, { limited: true, until: 9000, at: 1000 })
    expect(heard).toHaveBeenCalledOnce()
    expect(service.limitOf(claude)).toEqual({ until: 9000 })
    expect(service.limitsOf(claude)).toMatchObject({ reached: { limit: { until: 9000 }, at: 1000 }, reading: false })
    chat.limit = { limited: false, at: 1500 }
    expect(service.limitsOf(claude)).toMatchObject({ reached: undefined, allowedAt: 1500 })
    chat.limit = { limited: true, at: 1600 }
    expect(service.limitOf(claude)).toEqual({})
    following.dispose()
    service.note(claude, { limited: true, until: 9000, at: 2000 })
    expect(heard).toHaveBeenCalledOnce()
    vi.setSystemTime(9000)
    expect(service.limitOf(claude)).toBeUndefined()
    expect(read).not.toHaveBeenCalled()
  })

  it('verwirft die Meldung mit der alten Anmeldung und sagt, seit wann die neue gilt', () => {
    const { service, chat } = setup()
    chat.limit = { limited: true, at: 1000 }
    service.note(claude, { limited: true, at: 1000 })
    vi.setSystemTime(2000)
    const heard = vi.fn()
    service.onRead(heard)
    service.forget(claude)
    expect(service.limitsOf(claude)).toMatchObject({ reached: undefined, since: 2000 })
    expect(heard).toHaveBeenCalledOnce()
  })

  it('sagt, solange eine Abfrage läuft, und meldet jedem Zuhörer ihr Ende', async () => {
    const { service } = setup([{ used: 100, minutes: 300, resetsAt: 9000, reportedAt: 1000 }])
    const reading: boolean[] = []
    service.onRead(() => reading.push(service.limitsOf(claude).reading))
    const pending = service.read(claude, 'now')
    expect(service.limitsOf(claude).reading).toBe(true)
    await pending
    expect(reading).toEqual([false])
    expect(service.limitsOf(claude).reached?.limit).toEqual({ until: 9000 })
  })
})

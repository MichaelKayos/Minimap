import { jsonReviews } from '@src/main/adapters/app-data/review-profile'
import { it, expect, vi } from 'vitest'
import { absolutePath, sessionIdFrom } from '@src/shared/brands'
import { ticket } from '@tests/unit/builders'
import { memoryAppData } from '@tests/fakes/app-data'
import { config } from '../autopilot/start-ticket-world'
import { createAutomaticReview, VERSION_PROBE_MS } from '@src/main/independent-review/automatic-review'
import { KEEP_DAYS } from '@src/main/adapters/app-data/independent-store'
import type { NativeSessions } from '@src/main/sessions'

const root = absolutePath('/demo')
const build = ticket({ stage: 'build', hash: '1' })
const ready = { ...build, stage: 'verify', hash: '2', comments: 'Urteil des Umsetzers' }
const report = {
  sessionId: sessionIdFrom('00000000-0000-4000-8000-000000000001')!,
  verdict: { date: '2026-12-15', verdict: 'accept', reason: 'OK' },
  observations: ['Dialog'],
  unchecked: []
} as const
type Input = Parameters<NativeSessions['review']>[1]
function setup(cliVersion?: () => Promise<string | undefined>, account?: () => Promise<string | undefined>) {
  const { appData, files } = memoryAppData()
  let time = 0
  const review = vi.fn<NativeSessions['review']>(async (_root, input) => ({
    value: { ...report, revision: input.revision, observations: ['Dialog'], unchecked: [] }
  }))
  const material = vi.fn(async (): Promise<{ brief: string; revision: string; head: string; binary?: string[] }> => ({
    brief: 'Auftrag',
    revision: 'a'.repeat(40),
    head: 'a'.repeat(40)
  }))
  const reviewer: { id: string | undefined } = { id: 'claude' }
  const finding = vi.fn()
  const make = () =>
    createAutomaticReview({
      reviewProfile: jsonReviews(appData),
      review,
      material,
      notify: vi.fn(),
      finding,
      provider: () => reviewer.id,
      now: () => time,
      ...(cliVersion ? { cliVersion } : {}),
      ...(account ? { account } : {})
    })
  const service = make()
  const observe = (item = ready) => service.observe(root, [item], config)
  const later = (ms: number) => (time += ms)
  return { service, reviewer, make, review, material, observe, finding, appData, files, later }
}

it.each(['accept', 'return'] as const)('zählt nur eine tatsächlich beanstandete Fassung (%s)', async (verdict) => {
  const { service, review, observe, finding } = setup()
  service.set(root, true)
  await observe(build)
  review.mockImplementationOnce(async (_root, input) => ({
    value: {
      ...report,
      revision: input.revision,
      observations: ['Dialog'],
      unchecked: [],
      verdict: { ...report.verdict, verdict }
    }
  }))
  await observe()
  await observe()
  expect(finding).toHaveBeenCalledTimes(verdict === 'return' ? 1 : 0)
})
it('startet weder ohne Freigabe noch bei einem bereits prüfbaren Ticket', async () => {
  const { service, observe, review } = setup()
  await observe(build)
  await observe()
  expect(service.set(root, true)).toEqual({ enabled: true })
  await observe()
  await observe({ ...build, stage: 'ready' })
  await observe()
  expect(review).not.toHaveBeenCalled()
})
it('prüft einen Übergang genau einmal über parallele Meldungen und Neustart hinweg', async () => {
  const { service, observe, review, make } = setup()
  service.set(root, true)
  await observe(build)
  await Promise.all([observe(), observe()])
  expect(review).toHaveBeenCalledTimes(1)
  expect(review.mock.calls[0]?.[1].brief).not.toContain(ready.comments)
  const restarted = make()
  await restarted.observe(root, [build], config)
  await restarted.observe(root, [ready], config)
  expect(await restarted.read(root, ready.path)).toMatchObject({ enabled: true, state: 'complete', report })
  expect(review).toHaveBeenCalledTimes(1)
  expect((await restarted.read(absolutePath('/other'), ready.path)).enabled).toBe(false)
})
it('gibt einen Bericht nach einem Kontowechsel nicht mehr als aktuell aus (77.3, S-79)', async () => {
  let account: string | undefined = 'konto-1'
  const { service, observe, make } = setup(undefined, async () => account)
  service.set(root, true)
  await observe(build)
  await observe()
  expect(await service.read(root, ready.path)).toMatchObject({ state: 'complete', report })
  // Ein anderes Konto: Der Bericht bleibt mit seiner Herkunft lesbar, gilt aber nicht als aktuell.
  account = 'konto-2'
  expect(await service.read(root, ready.path)).toMatchObject({ state: 'stale', report })
  expect(await make().read(root, ready.path)).toMatchObject({ state: 'stale', report })
  // Ein unbekanntes Konto beweist keinen Wechsel; zurück beim ersten Konto ist er wieder aktuell.
  account = undefined
  expect(await service.read(root, ready.path)).toMatchObject({ state: 'complete' })
  account = 'konto-1'
  expect(await service.read(root, ready.path)).toMatchObject({ state: 'complete' })
})
it('lässt einen Bericht ohne gemerktes Konto bei jedem Konto gelten', async () => {
  const current: { account?: string } = {}
  const { service, observe } = setup(undefined, async () => current.account)
  service.set(root, true)
  await observe(build)
  await observe()
  current.account = 'konto-2'
  expect(await service.read(root, ready.path)).toMatchObject({ state: 'complete', report })
})
it('bricht die Session auch bei einer Änderung außerhalb des Tickets ab', async () => {
  const { service, observe, review, material } = setup()
  service.set(root, true)
  await observe(build)
  review.mockImplementationOnce(
    (_root, input) =>
      new Promise((resolve) => {
        input.signal.addEventListener('abort', () => resolve({ reason: 'unavailable' }), { once: true })
      })
  )
  const finished = observe()
  await vi.waitFor(() => expect(review).toHaveBeenCalledOnce())
  const input = review.mock.calls[0]![1]
  expect(input.allowed()).toBe(true)
  material.mockResolvedValue({ brief: 'Neu', revision: 'b'.repeat(40), head: 'b'.repeat(40) })
  service.recheck(root)
  await vi.waitFor(() => expect(input.signal.aborted).toBe(true))
  expect(input.allowed()).toBe(false)
  await finished
  expect((await service.read(root, ready.path)).report).toBeNull()
})
it.each(['Widerruf', 'Fassung', 'Abbruch', 'ungeprüft'])('vermeidet eine Bestätigung bei %s', async (reason) => {
  const { service, observe, review, material } = setup()
  service.set(root, true)
  await observe(build)
  review.mockImplementationOnce(async (_root, input: Input) => {
    expect(input.allowed()).toBe(true)
    if (reason === 'Widerruf') {
      service.set(root, false)
      expect(input.signal.aborted).toBe(true)
      expect(input.allowed()).toBe(false)
    }
    if (reason === 'Fassung')
      material.mockResolvedValue({ brief: 'Neu', revision: 'b'.repeat(40), head: 'b'.repeat(40) })
    if (reason === 'Abbruch') return { reason: 'unavailable' }
    return {
      value: {
        ...report,
        revision: input.revision,
        observations: ['Dialog'],
        unchecked: reason === 'ungeprüft' ? ['Test'] : []
      }
    }
  })
  await observe()
  const state = await service.read(root, ready.path)
  expect(state.state).not.toBe('complete')
  if (reason === 'ungeprüft') expect(state.report?.unchecked).toEqual(['Test'])
})

const pending = (_root: unknown, input: Input) =>
  new Promise<Awaited<ReturnType<NativeSessions['review']>>>((resolve) => {
    input.signal.addEventListener('abort', () => resolve({ reason: 'unavailable' }), { once: true })
  })

it('bleibt geprüft, wenn das Ticket danach einen Kommentar erhält', async () => {
  const { service, observe } = setup()
  service.set(root, true)
  await observe(build)
  await observe()
  const adopted = { ...ready, hash: '3', comments: '- 2026-12-15, Review: abnehmen — OK' }
  await observe(adopted)
  expect(await service.read(root, ready.path)).toMatchObject({ state: 'complete', report })
})
it('bricht bei einem Ticketkommentar nicht ab, wohl aber beim Verlassen der Prüfspalte', async () => {
  const { service, observe, review, material } = setup()
  service.set(root, true)
  await observe(build)
  review.mockImplementationOnce(async (_root, input) => {
    await observe({ ...ready, hash: '3' })
    expect(input.signal.aborted).toBe(false)
    return { value: { ...report, revision: input.revision, observations: ['Dialog'], unchecked: [] } }
  })
  await observe()
  expect((await service.read(root, ready.path)).state).toBe('complete')
  review.mockImplementationOnce(pending)
  material.mockResolvedValue({ brief: 'Neu', revision: 'b'.repeat(40), head: 'b'.repeat(40) })
  await observe(build)
  const second = observe({ ...ready, hash: '4' })
  await vi.waitFor(() => expect(review).toHaveBeenCalledTimes(2))
  void observe({ ...build, hash: '5' })
  await second
  expect(review.mock.calls[1]![1].signal.aborted).toBe(true)
})
it('wiederholt einen abgebrochenen Lauf derselben Fassung beim nächsten Übergang', async () => {
  const { service, observe, review } = setup()
  service.set(root, true)
  await observe(build)
  review.mockImplementationOnce(async () => ({ reason: 'unavailable' }))
  await observe()
  expect((await service.read(root, ready.path)).state).toBe('incomplete')
  await observe(build)
  await observe()
  expect(review).toHaveBeenCalledTimes(2)
  expect((await service.read(root, ready.path)).state).toBe('complete')
  await observe(build)
  await observe()
  expect(review).toHaveBeenCalledTimes(2)
})
it('zeigt eine abgelehnte CLI-Version und prüft erst mit einer anderen Version neu', async () => {
  let version = '2.1.400'
  const probe = vi.fn(async () => version)
  const { service, observe, review, later } = setup(probe)
  service.set(root, true)
  await observe(build)
  review.mockImplementation(async () => ({ reason: 'incompatible' }))
  await observe()
  expect(await service.read(root, ready.path)).toMatchObject({ state: 'unsupported', report: null })
  later(VERSION_PROBE_MS)
  await observe()
  expect(review).toHaveBeenCalledTimes(1)
  version = '2.1.346'
  review.mockImplementation(async (_root, input) => ({
    value: { ...report, revision: input.revision, observations: ['Dialog'], unchecked: [] }
  }))
  await observe()
  expect(review).toHaveBeenCalledTimes(1)
  later(VERSION_PROBE_MS)
  await observe()
  expect(review).toHaveBeenCalledTimes(2)
  expect((await service.read(root, ready.path)).state).toBe('complete')
})
it('liest die Einstellung im Ausgabestrom höchstens alle 500 ms', async () => {
  const { service, observe, review, appData, later } = setup()
  service.set(root, true)
  await observe(build)
  const reads = vi.spyOn(appData, 'read')
  review.mockImplementationOnce(async (_root, input) => {
    reads.mockClear()
    for (let part = 0; part < 100; part++) input.allowed()
    expect(reads.mock.calls.length).toBeLessThanOrEqual(1)
    later(500)
    appData.setKey('independent-reviews.json', root, false)
    expect(input.allowed()).toBe(false)
    return { reason: 'permission-required' }
  })
  await observe()
})
it('entfernt alte Ansprüche und lange unberührte Einträge beim Schreiben', async () => {
  const { service, observe, files, later } = setup()
  const legacy = JSON.stringify([root, ready.path, 'a'.repeat(40)])
  const old = JSON.stringify([root, 'alt.md'])
  service.set(root, true)
  await observe(build)
  files.set('independent-reviews.json', {
    ...(files.get('independent-reviews.json') as object),
    [legacy]: true,
    [old]: { head: 'h', revision: 'r', report: null, at: 0 }
  })
  later(KEEP_DAYS * 24 * 60 * 60 * 1000 + 1)
  await observe()
  const stored = files.get('independent-reviews.json') as Record<string, unknown>
  expect(stored).not.toHaveProperty(legacy)
  expect(stored).not.toHaveProperty(old)
  expect(stored[root]).toBe(true)
  expect((await service.read(root, ready.path)).state).toBe('complete')
})
it('meldet einen nicht lesbaren Schalter mit Grund', () => {
  const { service, appData } = setup()
  vi.spyOn(appData, 'read').mockReturnValue({ ok: false, reason: 'io' })
  expect(service.set(root, true)).toEqual({ reason: 'unreadable' })
})
it('nennt nicht gezeigte binäre Dateien immer als ungeprüft', async () => {
  const { service, observe, material } = setup()
  material.mockResolvedValue({ brief: 'A', revision: 'c'.repeat(40), head: 'c'.repeat(40), binary: ['logo.png'] })
  service.set(root, true)
  await observe(build)
  await observe()
  expect(await service.read(root, ready.path)).toMatchObject({
    state: 'incomplete',
    report: { unchecked: ['logo.png: binary'] }
  })
})

it('prüft im Standardkonto des Ordners und ohne eins gar nicht (mehrere-konten/08)', async () => {
  const { service, reviewer, observe, review } = setup()
  service.set(root, true)
  reviewer.id = undefined
  await observe(build)
  await observe()
  expect(review).not.toHaveBeenCalled()
  reviewer.id = 'claude:arbeit'
  await observe(build)
  await observe()
  expect(review.mock.calls.map(([, input]) => input.providerId)).toEqual(['claude:arbeit'])
})

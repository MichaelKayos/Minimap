import { createHash } from 'node:crypto'
import { it, expect, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { contentIn, memoryAppData } from '@tests/fakes/app-data'
import { APP_FILES, type AppFile } from '@src/main/ports/app-data'
import { createReviewHistory } from '@src/main/adapters/app-data/review-history'
import { reviewDecision } from '@src/shared/workflow/review-decision'
import type { ReviewHistoryReply } from '@src/shared/workflow/review-history'

const root = absolutePath('/geheimes-projekt')
const path = '.scratch/privat/issues/01-rechnung.md'
const start = 1_800_000_000_000
const period = 28 * 86_400_000
/** Die Ereignisse eines gelesenen Rückblicks; ein Grund statt Stand lässt den Test scheitern. */
function eventsOf(reply: ReviewHistoryReply) {
  if ('reason' in reply) throw new Error(reply.reason)
  return reply.events
}
const hash = createHash('sha256').update(root).digest('hex')
it('sammelt ohne Einwilligung nichts und beendet die Erfassung sofort', () => {
  const { appData, files } = memoryAppData()
  const history = createReviewHistory(appData, () => start)
  history.record(root, path, 'reopened')
  expect(history.read(root)).toEqual({ enabled: false, events: [] })
  expect(files.size).toBe(0)
  history.set(root, true)
  history.record(root, path, 'objection')
  expect(eventsOf(history.read(root))).toHaveLength(1)
  expect(history.set(root, false)).toEqual({ enabled: false, events: [] })
  history.record(root, path, 'repeat')
  expect(eventsOf(history.read(root))).toEqual([])
  expect(JSON.stringify([...files])).not.toContain('objection')
})
it('hält vier Ereignisarten mit pseudonymem Ticketbezug vier Wochen lang getrennt und ändert kein Urteil', () => {
  const { appData, files } = memoryAppData()
  let now = start
  const history = createReviewHistory(appData, () => now)
  const original = reviewDecision([{ checked: true, label: 'Kriterium' }], null)
  history.set(root, true)
  for (const kind of ['objection', 'finding', 'repeat', 'reopened'] as const) history.record(root, path, kind)
  now++
  history.record(root, path + '2', 'reopened')
  const state = { events: eventsOf(createReviewHistory(appData, () => now).read(root)) }
  expect(state.events.map((entry) => entry.kind)).toEqual(['objection', 'finding', 'repeat', 'reopened', 'reopened'])
  expect(new Set(state.events.map((e) => e.ticket)).size).toBe(2)
  expect(Object.keys(state.events[0]!).sort()).toEqual(['at', 'kind', 'ticket'])
  const local = JSON.stringify(files.get(APP_FILES.reviewHistory))
  expect(local).not.toContain(root)
  expect(local).not.toContain('rechnung')
  expect(eventsOf(history.read(absolutePath('/other')))).toEqual([])
  now = start + period
  expect(eventsOf(history.read(root))).toHaveLength(1)
  now++
  expect(eventsOf(history.read(root))).toEqual([])
  expect(reviewDecision([{ checked: true, label: 'Kriterium' }], null)).toEqual(original)
})
it('unterbricht bei einem Speicherfehler weder die eigentliche Aktion noch die Abschaltung', () => {
  const { appData } = memoryAppData()
  const history = createReviewHistory(appData, () => start)
  history.set(root, true)
  const write = vi.spyOn(appData, 'setKey').mockReturnValue({ ok: false, reason: 'io' })
  history.record(root, path, 'repeat')
  expect(history.set(root, false)).toEqual({ reason: 'not-deleted' })
  write.mockRestore()
  history.record(root, path, 'finding')
  expect(history.read(root)).toEqual({ reason: 'not-deleted' })
  expect(JSON.stringify(contentIn(appData, APP_FILES.reviewHistory))).not.toContain('finding')
})
it('bleibt nach gescheitertem Löschen auch nach einem Neustart aus und sammelt nichts', () => {
  const { appData } = memoryAppData()
  const history = createReviewHistory(appData, () => start)
  history.set(root, true)
  history.record(root, path, 'objection')
  const locked = {
    ...appData,
    setKey: (file: AppFile, key: string, value: unknown) => {
      if (file === APP_FILES.reviewHistory) return { ok: false, reason: 'io' } as const
      return appData.setKey(file, key, value)
    }
  }
  expect(createReviewHistory(locked, () => start).set(root, false)).toEqual({ reason: 'not-deleted' })
  const restarted = createReviewHistory(appData, () => start + 1)
  restarted.record(root, path, 'finding')
  expect(restarted.read(root)).toEqual({ reason: 'not-deleted' })
  expect(JSON.stringify(contentIn(appData, APP_FILES.reviewHistory))).not.toContain('finding')
  expect(restarted.set(root, false)).toEqual({ enabled: false, events: [] })
  expect(restarted.set(root, true)).toEqual({ enabled: true, events: [] })
  restarted.record(root, path, 'finding')
  expect(restarted.read(root)).toMatchObject({ enabled: true, events: [{ kind: 'finding' }] })
})
it('unterscheidet einen nicht lesbaren Rückblick von einem leeren', () => {
  const broken = createReviewHistory(memoryAppData({ 'review-history.json': { [hash]: { salt: 'x' } } }).appData)
  expect(broken.read(root)).toEqual({ reason: 'unavailable' })
  expect(createReviewHistory(memoryAppData().appData).read(root)).toEqual({ enabled: false, events: [] })
})

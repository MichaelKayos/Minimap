/** Die Fastlane hält andere Arbeit an (workflows/88), in einer Umgebung: vom Label auf GitHub bis zu den Sessions. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { pull } from '@tests/fakes/watched-pulls'
import { lane, MINUTE, office, ready, standing } from './office'

beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'] }))
afterEach(() => void vi.useRealTimers())

const [WORKS, HALTED] = ['waiting', 'angehalten']
const later = (minutes: number) => vi.setSystemTime(Date.now() + minutes * MINUTE)

/** Ein Lauf an Pull Request 2 arbeitet, dann kommt die Fastlane an 3. */
async function halted(options: Parameters<ReturnType<typeof office>['open']>[0] = {}) {
  const place = office()
  const app = await place.open(options)
  await app.read(ready(2), pull(3), pull(4))
  await place.stands(app, { 2: WORKS })
  await app.read(ready(2), lane(3), pull(4))
  await place.stands(app, { 2: HALTED, 3: WORKS })
  return { ...place, app }
}

describe('Anhalten', () => {
  it('hält die übrigen Läufe an, sobald ein Lauf an der Fastlane startet, nie ihren eigenen', async () => {
    const { app, settles, stands } = await halted()
    expect(app.halting.log).toEqual(['end session-1'])
    await settles()
    await stands(app, { 2: HALTED, 3: WORKS })
    expect(app.halting.log).toEqual(['end session-1'])
  })

  it('startet die Fastlane auch mit „Gleichzeitig“ 1 und der Grenze 1, obwohl ein anderer den Platz hält', async () => {
    await halted({ parallel: 1, settings: { pullRequestsAtOnce: 1 } })
  })

  it('hält auch an, wenn ein laufender Pull Request das Label erst bekommt', async () => {
    const { open, stands } = office()
    const app = await open()
    await app.read(ready(2), ready(3))
    await stands(app, { 2: WORKS, 3: WORKS })
    await app.read(ready(2), lane(3))
    await stands(app, { 2: HALTED, 3: WORKS })
  })

  it('lässt eine Session, die du übernommen hast, in Ruhe', async () => {
    const { open, stands, settles } = office()
    const app = await open()
    await app.read(ready(2), pull(3))
    await stands(app, { 2: WORKS })
    app.halting.standing = 'taken-over'
    await app.read(ready(2), lane(3))
    await stands(app, { 3: WORKS })
    await settles()
    expect(standing(app, 2)).toBe(WORKS)
    expect(app.halting.log).toEqual([])
  })

  it('lässt einen Lauf weiterarbeiten, den du selbst fortsetzt', async () => {
    const { app, settles, stands } = await halted()
    const run = app.runs().find((one) => one.pull?.number === '2')
    if (!run) throw new Error('Lauf fehlt')
    await app.app.monitor.control({ kind: 'resume', runId: run.runId, sequence: run.checkpoints.length }, app.page)
    await settles()
    await stands(app, { 2: WORKS, 3: WORKS })
  })
})

it('hält für einen Pull Request ohne Label an, dessen Datensatz ein Ticket eines Features mit Fastlane nennt', async () => {
  const { open, stands } = office()
  const text = [
    ...['---', 'schema_version: 3', 'id: pr-3', 'title: Demo', 'branch: feature/3', '---', '# Demo', ''],
    ...['## Tickets', '', '- `.scratch/eilig/issues/01-a.md`', '']
  ].join('\n')
  const app = await open({
    files: { '.minimap/pull-requests/pr-3.md': text },
    feature: async (folder) => folder === '.scratch/eilig'
  })
  await app.read(ready(2), pull(3))
  await stands(app, { 2: WORKS })
  await app.read(ready(2), ready(3))
  await stands(app, { 2: HALTED, 3: WORKS })
})

describe('Der Stapel während der Fastlane', () => {
  it('behält alles andere und startet es danach', async () => {
    const { app, settles, stands } = await halted()
    await app.read(ready(2), lane(3), ready(4))
    await settles()
    expect(standing(app, 4)).toBeUndefined()
    expect(app.row()).toMatchObject({ status: 'active', queued: 1 })
    await app.read(ready(2), lane(3, 'done'), ready(4))
    await stands(app, { 2: WORKS, 3: WORKS, 4: WORKS })
  })

  it('zeigt für die Ansicht, was hält, was ruht und was in welcher Folge wartet', async () => {
    const { app, tick, overview } = await halted()
    await app.read(ready(2), lane(3), ready(4), ready(5, 'P1'))
    await tick()
    const { lane: held, works } = overview()
    const pulls = (state: string) => works.filter((one) => one.state === state).map((one) => one.pull)
    expect(held).toMatchObject({ environment: '/projects/demo', pull: 3 })
    expect(pulls('halted')).toEqual([2])
    expect(pulls('waiting')).toEqual([5, 4])
  })
})

describe('Fortsetzen', () => {
  it.each([
    ['done trägt', () => [lane(3, 'done')]],
    ['gemergt ist', () => [{ ...lane(3), open: false, merged: true }]],
    ['geschlossen ist', () => [{ ...lane(3), open: false }]],
    ['das Label verliert', () => [ready(3)]]
  ])('weckt die angehaltenen, wenn der Pull Request %s', async (_, pulls) => {
    const { app, stands } = await halted()
    await app.read(ready(2), ...pulls())
    await stands(app, { 2: WORKS })
    expect(app.halting.log).toEqual(['end session-1', 'wake session-1'])
  })

  it('weckt sie, wenn der Lauf abgebrochen ist', async () => {
    const { app, stands } = await halted()
    await app.cancel()
    await stands(app, { 2: WORKS })
  })

  it('weckt sie, solange die Fastlane einen Menschen braucht, und hält wieder an, wenn sie weiterarbeitet', async () => {
    const { app, stands } = await halted()
    app.sessions.set('resting')
    await stands(app, { 2: WORKS })
    app.sessions.set('working')
    await stands(app, { 2: HALTED })
  })

  it('beendet den Halt nicht, nur weil GitHub nicht lesbar ist, und auch dann nicht für immer', async () => {
    const { app, settles, stands } = await halted()
    app.watched.mockResolvedValue({ reason: 'offline' })
    await app.read(ready(2), lane(3))
    later(3 * 60)
    await settles()
    await stands(app, { 2: HALTED, 3: WORKS })
    app.sessions.set('resting')
    await stands(app, { 2: WORKS })
  })
})

describe('Zwei Fastlanes', () => {
  it('kommen nacheinander, die ältere zuerst; die übrige Arbeit wartet auf beide', async () => {
    const { app, settles, stands, overview } = await halted()
    later(1)
    await app.read(ready(2), lane(3), lane(4, 'P0'))
    await settles()
    await stands(app, { 2: HALTED, 3: WORKS, 4: undefined })
    await app.read(ready(2), lane(3, 'done'), lane(4, 'P0'))
    await stands(app, { 2: HALTED, 4: WORKS })
    expect(overview().lane).toMatchObject({ pull: 4 })
    await app.read(ready(2), lane(3, 'done'), lane(4, 'done'))
    await stands(app, { 2: WORKS, 4: WORKS })
  })

  it('lassen die zweite vor, solange die erste einen Menschen braucht', async () => {
    const { app, settles, stands } = await halted()
    later(1)
    await app.read(ready(2), lane(3), lane(4))
    await settles()
    app.sessions.set('resting')
    await stands(app, { 2: HALTED, 4: WORKS })
  })
})

describe('Nach einem Neustart', () => {
  it('bleibt angehalten, solange die Fastlane arbeitet, und geht danach weiter', async () => {
    const { known, quit, open, stands, settles } = await halted()
    quit()
    const app = await open({ machine: known, offline: true })
    app.sessions.set('working')
    await settles()
    expect([standing(app, 2), standing(app, 3)]).toEqual([HALTED, WORKS])
    await app.cancel()
    later(2)
    await stands(app, { 2: WORKS })
  })

  it('geht weiter, wenn die Fastlane inzwischen abgenommen ist', async () => {
    const { known, quit, open, stands } = await halted()
    quit()
    const app = await open({ machine: known, pulls: [ready(2), lane(3, 'done')] })
    await app.read(ready(2), lane(3, 'done'))
    later(2)
    await stands(app, { 2: WORKS })
  })
})

/** Mehrere offene Umgebungen auf einem Rechner (workflows/88): Die Fastlane gilt in allen, ein Pull Request nur in einer. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { labels, pull } from '@tests/fakes/watched-pulls'
import { only } from './chain-harness'
import { lane, MINUTE, office, ready, standing } from './office'

beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'] }))
afterEach(() => void vi.useRealTimers())

const [WORKS, HALTED] = ['waiting', 'angehalten']
const [one, two] = [absolutePath('/projects/eins'), absolutePath('/projects/zwei')]

/** Zwei Umgebungen; in der ersten arbeitet ein Lauf an 2, in der zweiten kommt die Fastlane an 3. */
async function both() {
  const place = office()
  const first = await place.open({ root: one })
  const second = await place.open({ root: two })
  await first.read(ready(2))
  await place.stands(first, { 2: WORKS })
  await second.read(pull(2), lane(3))
  await place.until(() => expect([standing(first, 2), standing(second, 3)]).toEqual([HALTED, WORKS]))
  return { ...place, first, second }
}

describe('Die Fastlane', () => {
  it('hält Läufe in jeder offenen Umgebung an und setzt sie dort fort', async () => {
    const { first, second, stands } = await both()
    await second.read(pull(2), lane(3, 'done'))
    await stands(first, { 2: WORKS })
    expect(first.halting.log).toEqual(['end session-1', 'wake session-1'])
  })

  it('lässt auch eine Umgebung nichts anderes starten, die erst währenddessen öffnet', async () => {
    const { open, settles } = await both()
    const third = await open({ root: absolutePath('/projects/drei') })
    await third.read(ready(5))
    await settles()
    expect(third.runs()).toEqual([])
    expect(third.row()).toMatchObject({ status: 'active', queued: 1 })
  })

  it('gilt nicht mehr, wenn ihre Umgebung schließt', async () => {
    const { first, second, stands } = await both()
    second.world.gone = true
    vi.setSystemTime(Date.now() + 2 * MINUTE)
    await stands(first, { 2: WORKS })
  })
})

describe('Dasselbe Repository in zwei Umgebungen', () => {
  it('bearbeitet einen Pull Request nur in einer, auch später', async () => {
    const { open, settles, until } = office()
    const first = await open({ root: one })
    const second = await open({ root: two })
    await Promise.all([first.read(ready(2)), second.read(ready(2))])
    const count = () => first.runs().length + second.runs().length
    await until(() => expect(count()).toBe(1))
    await settles()
    expect(count()).toBe(1)
    const winner = first.runs().length ? first : second
    await winner.cancel()
    await settles()
    expect(count()).toBe(1)
  })
})

it('hält zwischen „Umsetzen“ und „Review“ durch und geht mit done weiter', async () => {
  const { open, stands, settles, until } = office()
  const first = await open({ root: one })
  const second = await open({ root: two, definitions: [...only('implement'), ...only('review')] })
  await first.read(ready(5))
  await stands(first, { 5: WORKS })
  await second.read(lane(3))
  await stands(first, { 5: HALTED })
  await until(() => expect(standing(second, 3)).toBe(WORKS))
  const state = () => second.runs().map((run) => [run.definition.id, run.checkpoints.at(-1)?.state.status])
  second.sessions.set('resting')
  const checked = lane.checked(3)
  await second.read(checked)
  await second.tick()
  vi.setSystemTime(Date.now() + 2 * MINUTE)
  await second.read(checked)
  await until(() => expect(state()).toContainEqual(['implement', 'completed']))
  await settles()
  expect(standing(first, 5)).toBe(HALTED)
  await until(() => expect(state()).toContainEqual(['review', WORKS]))
  expect(first.halting.log).toEqual(['end session-1'])
  second.sessions.set('resting')
  const done = { ...checked, labels: labels('ready-for-dev', 'fastlane', 'done') }
  await second.read(done)
  await stands(first, { 5: WORKS })
})

it('hält nach einem fertigen Lauf noch durch und geht ohne done weiter, wenn nichts mehr kommt', async () => {
  const { open, stands, settles, until } = office()
  const first = await open({ root: one })
  const second = await open({ root: two, definitions: only('implement') })
  await first.read(ready(5))
  await stands(first, { 5: WORKS })
  await second.read(lane(3))
  await stands(first, { 5: HALTED })
  await until(() => expect(standing(second, 3)).toBe(WORKS))
  second.sessions.set('resting')
  const checked = lane.checked(3)
  await second.read(checked)
  await second.tick()
  vi.setSystemTime(Date.now() + 2 * MINUTE)
  await second.read(checked)
  await stands(second, { 3: 'completed' })
  await settles()
  vi.setSystemTime(Date.now() + MINUTE)
  await settles()
  expect(first.halting.log).toEqual(['end session-1'])
  vi.setSystemTime(Date.now() + 2 * MINUTE)
  await second.read(checked)
  await stands(first, { 5: WORKS })
})

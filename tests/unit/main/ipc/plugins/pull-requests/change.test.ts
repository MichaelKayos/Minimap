/** Was eine Änderung an der Route `change` anstößt: den Autopiloten und, nur bei der Fastlane, ein Lesen von GitHub. */
import { expect, it } from 'vitest'
import { pullRequests } from '@src/shared/contract/pull-requests'
import type { PrPlatform } from '@src/shared/pr-platform'
import type { PrAction } from '@src/shared/pull-requests'
import { newRecord } from '@src/main/pull-requests/records'
import { root, settled, setUp } from './plugin-harness'

const github: PrPlatform = {
  ...{ kind: 'github', repository: 'x/y', number: 7, url: 'https://github.com/x/y/pull/7' },
  ...{ draft: false, author: 'kim', labels: [], head: 'a'.repeat(40) }
}
const input = { contextId: 'c', title: 'CSV', description: '', tickets: [], branch: 'feature/csv', base: 'main' }

/** Abgeglichen, mit einem aktiven Autopiloten; danach zählt nur noch die Änderung. */
async function synchronized() {
  const world = setUp([{ ...newRecord('one', input), platform: github, local: false }])
  const { route, page, contributions, activate, touch, watched } = world
  contributions.environmentOpened(root)
  activate()
  const synced = await route.call(pullRequests.sync, undefined, page)
  if (!('value' in synced)) throw Error(synced.reason)
  await settled()
  touch.mockClear()
  watched.mockClear()
  const change = async (action: PrAction, revision = synced.value.revision) => {
    const outcome = await route.call(pullRequests.change, { revision, action }, page)
    await settled()
    return outcome
  }
  return { ...world, change }
}

it.each<[string, PrAction, number, number]>([
  ['ein Stern weckt den Autopiloten, ohne GitHub zu lesen', { kind: 'favorite', id: 'one' }, 1, 0],
  ['die Fastlane weckt ihn und liest', { kind: 'fastlane', id: 'one', on: true }, 1, 1],
  ['eine verknüpfte Session weckt ihn nicht', { kind: 'link-session', id: 'one', session: 's' }, 0, 0]
])('%s', async (_name, action, touched, read) => {
  const { change, touch, watched } = await synchronized()
  expect(await change(action)).toHaveProperty('value')
  expect(touch).toHaveBeenCalledTimes(touched)
  expect(watched).toHaveBeenCalledTimes(read)
})

it('eine abgelehnte Änderung stößt nichts an', async () => {
  const { change, touch, watched } = await synchronized()
  expect(await change({ kind: 'fastlane', id: 'one', on: true }, 0)).toEqual({ reason: 'stale' })
  expect(touch).not.toHaveBeenCalled()
  expect(watched).not.toHaveBeenCalled()
})

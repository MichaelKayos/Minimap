/** Fastlane an einem Pull Request (workflows/87): erst GitHub, dann derselbe Stand in den Daten der App. */
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import type { PrPlatform } from '@src/shared/pr-platform'
import type { PullRequest } from '@src/shared/pull-requests'
import type { PullRequestGit } from '@src/main/ports/pull-request-git'
import { setFastlane } from '@src/main/pull-requests/fastlane'
import { newRecord } from '@src/main/pull-requests/records'
import { combine, type ProjectState } from '@src/main/pull-requests/state'
import { memoryFiles } from '@tests/fakes/memory-files'

const root = absolutePath('/test')
const github: PrPlatform = {
  kind: 'github',
  repository: 'org/demo',
  number: 12,
  url: 'https://github.com/org/demo/pull/12',
  head: 'abc',
  labels: ['ui'],
  draft: true,
  author: 'Ada'
}
const draft = { contextId: 'work', title: 'CSV', description: '', branch: 'csv', base: 'main', tickets: [] }
const record = (fields: Partial<PullRequest> = {}): PullRequest => ({
  ...newRecord('pr-csv', draft),
  platform: github,
  ...fields
})

function setup(remote: PullRequest[] = [], definitions?: string) {
  const files = memoryFiles(definitions === undefined ? {} : { '.minimap/pr-labels.json': definitions })
  const state: ProjectState = {
    revision: 0,
    selections: {},
    pending: {},
    integrated: [],
    order: [],
    favoriteOrder: [],
    remote,
    personal: {},
    syncedAt: null,
    login: null
  }
  const fastlane = vi.fn<PullRequestGit['fastlane']>(async () => ({ value: true }))
  const set = (pr: PullRequest, on: boolean) => setFastlane({ files, remote: { fastlane } }, root, state, pr, on)
  const labels = (pr: PullRequest) => combine(state, [pr])[0]?.platform?.labels
  return { state, fastlane, set, labels }
}

describe('Fastlane an einem Pull Request', () => {
  it('zeigt das Label sofort, ohne die übrigen und den Datensatz zu ändern', async () => {
    const pr = record()
    const { set, labels } = setup([record({ id: 'gh-12', local: false })])
    expect(await set(pr, true)).toBeUndefined()
    expect(labels(pr)).toEqual(['ui', 'fastlane'])
    expect(pr.platform?.labels).toEqual(['ui'])
    expect(await set(pr, false)).toBeUndefined()
    expect(labels(pr)).toEqual(['ui'])
  })

  it('zeigt es auch vor dem ersten Abgleich, und nur einmal', async () => {
    const pr = record({ favorite: true })
    const { set, labels, state } = setup()
    await set(pr, true)
    expect(labels(pr)).toEqual(['ui', 'fastlane'])
    expect(combine(state, [pr])).toHaveLength(1)
    expect(state.remote[0]).toMatchObject({ local: false, favorite: false })
  })

  it('gibt Farbe und Beschreibung des Projekts mit; ohne Eintrag keine', async () => {
    const defined = setup([], '[{"name":"fastlane","color":"D93F0B","description":"Vorrang"}]')
    await defined.set(record(), true)
    expect(defined.fastlane).toHaveBeenCalledWith(root, expect.anything(), {
      on: true,
      looks: { color: 'D93F0B', description: 'Vorrang' }
    })
    const bare = setup()
    await bare.set(record(), true)
    expect(bare.fastlane).toHaveBeenCalledWith(root, expect.anything(), { on: true, looks: {} })
  })

  it.each(['offline', 'signed-out', 'rate-limit', 'forbidden', 'unavailable'] as const)(
    'nennt den Grund und lässt den Stand, wie er war: %s',
    async (reason) => {
      const pr = record()
      const { set, fastlane, labels, state } = setup()
      fastlane.mockResolvedValue({ reason })
      expect(await set(pr, true)).toBe(reason)
      expect(labels(pr)).toEqual(['ui'])
      expect(state.remote).toEqual([])
    }
  )

  it.each([
    ['ohne GitHub', { platform: null }, 'unsupported'],
    ['geschlossen', { closed: true }, 'blocked'],
    ['gemergt', { merged: true }, 'blocked']
  ])('fragt GitHub nicht: %s', async (_name, fields, reason) => {
    const { set, fastlane } = setup()
    expect(await set(record(fields), true)).toBe(reason)
    expect(fastlane).not.toHaveBeenCalled()
  })
})

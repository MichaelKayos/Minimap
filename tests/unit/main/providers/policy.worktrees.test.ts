/** Kontoauswahl und Standardkonto folgen dem Projekt, wo der Worktree auch liegt (mehrere-konten/21, D23, D24). */
import { expect, it } from 'vitest'
import { jsonProviderProfile } from '@src/main/adapters/app-data/provider-profile'
import type { ProjectPlaces } from '@src/main/ports/project-places'
import { createProviderPolicy } from '@src/main/providers'
import { defaultAccountOf } from '@src/shared/accounts/instance'
import { absolutePath } from '@src/shared/brands'
import { targets } from '@src/shared/provider-settings'

const work = 'claude:arbeit'
/** `/fern/x` ist ein Worktree von `/projekt`, `/kaputt` einer ohne erreichbares Repository. */
const places: ProjectPlaces = {
  counterpart(path) {
    if (path.startsWith('/kaputt')) return undefined
    return path.replace(/^\/fern\/x/, '/projekt')
  }
}
function setup(settings: Record<string, unknown>) {
  const data = { read: (name: string) => ({ ok: true, value: name.includes('policy') ? {} : settings }) }
  const profile = jsonProviderProfile({ ...data, update: () => ({ ok: true }) } as never, 'posix', places)
  const choice = profile.accountChoice
  const policy = createProviderPolicy(() => [], 'posix', 'claude', undefined, undefined, undefined, choice)
  const load = (root: string) => profile.load(absolutePath(root), () => targets.background)!
  return { policy, load, standard: (root: string) => defaultAccountOf(load(root)) }
}

it('gilt in einem Worktree an einem eigenen Ort, als Umgebung und als Arbeitsordner', () => {
  const { policy, load } = setup({ 'accounts:/projekt': ['claude'] })
  expect(policy.accountStop('/fern/x', work)).toBe('account-off')
  expect(policy.accountStop('/anders', work, '/fern/x/web')).toBe('account-off')
  expect(policy.accountStop('/fern/x', 'claude')).toBeUndefined()
  expect(policy.accountStop('/fern/y', work)).toBeUndefined()
  expect(load('/fern/x')).toMatchObject({ inheritedAccounts: ['claude'] })
})

it('gilt je Unterordner auch im Worktree', () => {
  const { policy } = setup({ 'accounts:/projekt/web': ['claude'] })
  expect(policy.accountStop('/fern/x/web', work)).toBe('account-off')
  expect(policy.accountStop('/fern/x', work)).toBeUndefined()
})

it('startet kein Konto in einem Worktree ohne feststellbares Projekt, aber nur, wenn es Auswahlen gibt', () => {
  const { policy, load } = setup({ 'accounts:/projekt': ['claude'] })
  expect(policy.accountStop('/kaputt', 'claude')).toBe('project-unknown')
  expect(policy.accountStop('/kaputt', 'ollama')).toBeUndefined()
  expect(policy.attach('/kaputt', '/kaputt')).toBe(true)
  expect(load('/kaputt')).toMatchObject({ projectUnknown: true, inheritedAccounts: [] })
  expect(setup({}).policy.accountStop('/kaputt', 'claude')).toBeUndefined()
  expect(setup({}).load('/kaputt')).not.toHaveProperty('projectUnknown')
})

it('nimmt die eigene Auswahl eines Worktrees, dessen Projekt sich nicht feststellen lässt', () => {
  const { policy, load } = setup({ 'accounts:/kaputt': [work] })
  expect(policy.accountStop('/kaputt', work)).toBeUndefined()
  expect(policy.accountStop('/kaputt', 'claude')).toBe('account-off')
  expect(load('/kaputt')).not.toHaveProperty('projectUnknown')
})

it('übernimmt das Standardkonto des Projekts, bis der Worktree ein eigenes hat', () => {
  const global = { account: 'claude:privat', 'account:/projekt': work }
  expect(setup(global).standard('/fern/x')).toBe(work)
  expect(setup({ ...global, 'account:/fern/x': 'claude' }).standard('/fern/x')).toBe('claude')
  expect(setup(global).standard('/anders')).toBe('claude:privat')
  expect(setup(global).standard('/kaputt')).toBe('claude:privat')
  expect(setup({ account: 'claude:privat' }).standard('/fern/x')).toBe('claude:privat')
  expect(setup(global).load('/projekt')).not.toHaveProperty('inheritedAccount')
})

/** Ein Label als Auslöser (workflows/71): verglichen wie auf GitHub. */
import { expect, it } from 'vitest'
import { wakes, wakesOf } from '@src/shared/workflows/trigger-events'

const env = '/a'

it('vergleicht ein Label wie GitHub ohne Groß- und Kleinschreibung, jedes andere Feld genau', () => {
  const list = (where: Record<string, string | { prefix: string }>) =>
    wakesOf({ kind: 'event', event: 'pull-requests.label-added', where }, env)
  const added = {
    name: 'pull-requests.label-added',
    payload: { environment: env, label: 'Ready-For-Dev', branch: 'Feature/a' }
  }
  expect(wakes(added, list({ label: 'ready-for-dev' }))).toBe(true)
  expect(wakes(added, list({ label: { prefix: 'READY-' } }))).toBe(true)
  expect(wakes(added, list({ label: 'ready' }))).toBe(false)
  expect(wakes(added, list({ branch: 'feature/a' }))).toBe(false)
})

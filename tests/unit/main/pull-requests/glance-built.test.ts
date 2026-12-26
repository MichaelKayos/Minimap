/** Alles gebaut und niemand mehr daran: Der Pull Request wartet auf die Prüfung (remote-control/24). */
import { expect, it } from 'vitest'
import { glanceOf } from '@src/main/pull-requests'
import { newRecord } from '@src/main/pull-requests/records'
import { defaultConfig } from '@src/shared/workflow/config'
import { ticket } from '../../builders'

const config = defaultConfig(
  { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Nachprüfen', closed: 'Geschlossen' },
  'P',
  'F',
  'B'
)
const platform = {
  kind: 'github' as const,
  number: 7,
  url: '',
  draft: true,
  head: 'a',
  author: 'kim',
  repository: 'org/shop'
}
const record = newRecord('x', { title: 'X', description: '', branch: 's', base: 'main', tickets: [], contextId: '' })
const glance = (stages: string[], labels: string[] = []) =>
  glanceOf(
    { ...record, platform: { ...platform, labels } },
    stages.map((stage, index) => ({ path: `${index}`, ticket: ticket({ stage }) })),
    config
  )

it('steht zur Prüfung, sobald das letzte Ticket gebaut ist, und lässt sich nicht noch einmal übergeben', () => {
  expect(glance(['verify', 'build'])).toMatchObject({ review: false, ready: true })
  const built = glance(['verify', 'verify'])
  expect(built).toMatchObject({ review: true, progress: { built: 2, total: 2 } })
  expect(built).not.toHaveProperty('ready')
  expect(glance(['verify'], ['autopilot', 'autopilot:running'])).toMatchObject({ review: false, handover: 'running' })
})

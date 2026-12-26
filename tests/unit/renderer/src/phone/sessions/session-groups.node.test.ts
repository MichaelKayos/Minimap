import { expect, it } from 'vitest'
import type { RemoteRow } from '@src/shared/remote'
import { isReadOnly, projectsOf, sessionGroups } from '@src/renderer/src/phone/sessions/session-groups'

const row = (id: string, status: RemoteRow['status']): RemoteRow => ({
  id,
  status,
  title: id,
  project: 'minimap',
  provider: 'codex',
  kind: 'native'
})

it('stellt oben hin, was dich braucht, und lässt leere Gruppen weg', () => {
  const groups = sessionGroups([row('a', 'free'), row('b', 'needs-you'), row('c', 'free')])
  expect(groups.map(({ status, trees }) => [status, trees.map(({ front }) => front.id)])).toEqual([
    ['needs-you', ['b']],
    ['free', ['a', 'c']]
  ])
})

it('nennt jedes Projekt einmal, nach dem Alphabet', () => {
  const shop = { ...row('b', 'free'), project: 'shop' }
  expect(projectsOf([shop, row('a', 'free'), { ...shop, id: 'c' }])).toEqual(['minimap', 'shop'])
})

it('erkennt, wo sich nur lesen lässt', () => {
  expect((['chat', 'terminal', undefined] as const).map((place) => isReadOnly({ place }))).toEqual([
    false,
    false,
    false
  ])
  expect((['external', 'background', 'vscode', 'desktop'] as const).every((place) => isReadOnly({ place }))).toBe(true)
  expect(isReadOnly({ place: 'chat', closed: true })).toBe(true)
})

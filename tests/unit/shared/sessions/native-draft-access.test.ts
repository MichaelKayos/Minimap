import { parse } from 'valibot'
import { expect, it } from 'vitest'
import { draftAccess, draftRevision, narrowerChoice, savedDraft } from '@src/shared/sessions/native-draft'
import type { DraftAccess } from '@src/shared/sessions/native-draft'

const reading = { model: 'm', effort: null, profile: 'read-only' as const }
const draft = { text: '', quote: '', references: [], items: [] }

it.each<[DraftAccess | undefined]>([
  [undefined],
  ['unclear'],
  [{ profile: 'read-only' }],
  [{ profile: 'approval' }],
  [{ profile: 'approval', shell: true }],
  [{ profile: 'workspace' }],
  [{ profile: 'full' }]
])('%j kommt aus der Kennung der Fassung zurück, im unveränderten Format', (access) => {
  const revision = draftRevision('0b2bcfa8-161a-4896-ae95-df56a14b722f', access)
  const read = parse(savedDraft, { ...draft, revision, options: reading })
  expect(draftAccess(read)).toEqual(access)
})

it('ohne Angabe gilt eine Einzelfreigabe als gewählt, „Nur lesen“ als unklar', () => {
  const options = { ...reading, profile: 'approval' as const, shell: true as const }
  expect(draftAccess({ revision: 'r', options })).toEqual({ profile: 'approval', shell: true })
  expect(draftAccess({ revision: 'r', options: reading })).toBe('unclear')
  expect(draftAccess({ revision: 'fremd:r', options: reading })).toBe('unclear')
  expect(draftAccess({ revision: 'r', options: undefined })).toBeUndefined()
})

it('von zwei Wahlen gilt die engere, eine unklare bleibt unklar', () => {
  expect(narrowerChoice({ profile: 'workspace' }, { profile: 'read-only' })).toEqual({ profile: 'read-only' })
  expect(narrowerChoice({ profile: 'workspace' }, undefined)).toEqual({ profile: 'workspace' })
  expect(narrowerChoice({ profile: 'workspace' }, 'unclear')).toBe('unclear')
  expect(narrowerChoice('unclear', { profile: 'read-only' })).toEqual({ profile: 'read-only' })
})

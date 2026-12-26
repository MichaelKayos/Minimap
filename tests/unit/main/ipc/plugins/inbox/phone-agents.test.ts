// Agenten vom Handy anlegen, ändern und freigeben (remote-control/81), über einem echten Ordner.
import { afterEach, beforeEach, expect, it } from 'vitest'
import { editableProfile } from '@src/shared/agent-inbox/profile-fields'
import type { InboxProfileWrite } from '@src/shared/agent-inbox/profile-edit'
import { phoneBench } from './phone.testutil'

let bench: Awaited<ReturnType<typeof phoneBench>>
beforeEach(async () => void (bench = await phoneBench()))
afterEach(() => bench.dispose())

const save = (write: InboxProfileWrite, confirmed = false) => bench.agents.save({ root: bench.root, write, confirmed })
async function team() {
  const read = await bench.agents.list({ root: bench.root })
  if ('reason' in read) throw new Error(read.reason)
  return read.value
}
async function open(id: string) {
  const read = await bench.agents.read({ root: bench.root, id })
  if ('reason' in read) throw new Error(read.reason)
  return read.value
}
const fresh = { ...editableProfile(), name: 'Tester', body: 'Du testest.' }

it('nennt Agenten, Vorlagen und Dateien, die keine sind', async () => {
  await bench.agent('kaputt', '')
  const { agents, broken, templates } = await team()
  expect(agents.map(({ id }) => id).toSorted()).toEqual(['aus', 'reviewer'])
  expect(broken).toEqual(['kaputt.md'])
  expect(templates.length).toBeGreaterThan(0)
  expect(templates.every(({ name, body }) => name && body)).toBe(true)
})

it('legt einen Agenten an; bis zur Freigabe genau dieser Fassung ist er nicht freigegeben', async () => {
  expect(await save({ kind: 'new', fields: fresh })).toEqual({ value: { id: 'tester' } })
  expect((await team()).agents.find(({ id }) => id === 'tester')).toMatchObject({ unapproved: true })
  const { review } = await open('tester')
  expect(review).toMatchObject({ first: true })
  const { root } = bench
  expect(await bench.agents.approve({ root, id: 'tester', token: 'veraltet' })).toEqual({ reason: 'changed' })
  expect(await bench.agents.approve({ root, id: 'tester', token: review!.token })).toEqual({ value: true })
  expect((await open('tester')).review).toBeUndefined()
  expect(await save({ kind: 'new', fields: fresh })).toEqual({ reason: 'exists' })
})

it('schreibt weitere Rechte erst nach einem Ja und nennt danach, was sich geändert hat', async () => {
  await save({ kind: 'new', fields: fresh })
  const first = await open('tester')
  await bench.agents.approve({ root: bench.root, id: 'tester', token: first.review!.token })
  const fields = { ...first.fields, capabilityProfile: 'full' as const }
  const write = { kind: 'edit' as const, id: 'tester', version: first.version, fields }
  expect(await save(write)).toEqual({ value: { confirm: true } })
  expect(await bench.textOf('tester')).toContain('read-only')
  expect(await save(write, true)).toEqual({ value: { id: 'tester' } })
  expect((await open('tester')).review).toMatchObject({ changed: ['rights'] })
})

it('überschreibt keine Fassung, die inzwischen jemand anderes schrieb', async () => {
  const { version, fields } = await open('reviewer')
  await bench.agent('reviewer', 'Prüferin')
  expect(await save({ kind: 'edit', id: 'reviewer', version, fields })).toEqual({ reason: 'changed' })
  expect(await bench.textOf('reviewer')).toContain('Prüferin')
  expect(await bench.agents.read({ root: bench.root, id: 'weg' })).toEqual({ reason: 'missing' })
})

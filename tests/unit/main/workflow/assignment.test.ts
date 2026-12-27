import { jsonReviews } from '@src/main/adapters/app-data/review-profile'
import { createSerially } from '@src/main/workflow/board'
import { createWorkflowReader } from '@src/main/workflow/read'
import { config } from '../autopilot/start-ticket-world'
import { createHash } from 'node:crypto'
import { expect, it } from 'vitest'
import fixture from '@fixtures/workflow/assignment.json'
import { absolutePath } from '@src/shared/brands'
import { readTicket } from '@src/shared/workflow/markdown'
import { relativePath } from '@src/shared/workflow/paths'
import { readCheckPlan } from '@src/shared/workflow/check-plan'
import { compareAssignment } from '@src/shared/workflow/assignment'
import { prunedAssignments } from '@src/main/adapters/app-data/assignments-review'
import { createAssignments } from '@src/main/workflow/assignment'
import { memoryAppData } from '@tests/fakes/app-data'
import { memoryFiles } from '@tests/fakes/memory-files'

const root = absolutePath('/app')
const entry = relativePath(fixture.path)!
const ticket = (text: string) => readTicket(entry, text, createHash('sha256').update(text).digest('hex'))!
const original = ticket(fixture.original)
const changed = ticket(fixture.changed)
const head = 'a'.repeat(40)
function setup(text = fixture.original) {
  const { appData } = memoryAppData()
  const files = memoryFiles({ [entry]: text, [fixture.spec]: '# Login\nPIN' })
  return createAssignments(files, jsonReviews(appData), { head: async () => ({ value: head }) })
}
it('behält beim zweiten Start und nach zwei Nacharbeiten den ersten Auftrag samt fehlendem Prototyp', async () => {
  const store = setup()
  expect(store.read(root, entry)).toBeNull()
  await store.capture(root, root, original)
  const saved = store.read(root, entry)
  expect(saved).toMatchObject({
    commit: head,
    criteria: ['Login', 'Logout'],
    sources: [
      { path: fixture.spec, text: '# Login\nPIN' },
      { path: 'prototype.html', hash: null }
    ]
  })
  for (const next of [original, changed, changed]) await store.capture(root, root, next)
  expect(store.read(root, entry)).toEqual(saved)
  expect(store.read(absolutePath('/other'), entry)).toBeNull()
})
it('gibt ausschließlich die unveränderte HTML-Referenz des Auftrags für das Studio zurück', async () => {
  const { appData } = memoryAppData()
  const path = relativePath('prototype.html')!
  const files = memoryFiles({ [entry]: fixture.original, [path]: '<button>Dialog</button>' })
  const store = createAssignments(files, jsonReviews(appData), { head: async () => ({ value: head }) })
  expect(await store.design(root, entry)).toBeNull()
  await store.capture(root, root, original)
  expect(await store.design(root, entry)).toMatchObject({ path })
  await files.update(root, path, () => '<button>Neu</button>')
  expect(await store.design(root, entry)).toBeNull()
})
it('trennt Ergänzungen, Entfernungen und Änderungen und meldet doppelte Überschriften', async () => {
  const store = setup()
  await store.capture(root, root, original)
  const saved = store.read(root, entry)!
  const next = { ...saved, criteria: changed.criteria.map((item) => item.label), sections: changed.sections }
  const changes = compareAssignment(saved, next)
  expect(changes).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ kind: 'added', after: 'Hilfe' }),
      expect.objectContaining({ kind: 'removed', before: 'Logout' }),
      expect.objectContaining({ kind: 'changed', before: 'PIN', after: 'Passwort' })
    ])
  )
  expect(compareAssignment(saved, { ...next, sections: [...changed.sections, ...changed.sections] })).toContainEqual(
    expect.objectContaining({ kind: 'ambiguous' })
  )
  const clean = { ...saved, sources: [] }
  expect(compareAssignment(clean, clean)).toEqual([])
  expect(compareAssignment(clean, { ...clean, criteria: ['Login', 'Hilfe'] })).toEqual([
    { field: 'criteria/1', kind: 'changed', before: 'Logout', after: 'Hilfe' }
  ])
})
it('vergleicht den Boardstand vor dem Start und legt beim Lesen kein Original an', async () => {
  const state = { readWorkflow: createWorkflowReader(), serially: createSerially() }
  const store = setup()
  const view = () => store.view(state, root, config, entry)
  const { original, current } = await view()
  expect(original).toBeNull()
  expect(await store.begin(state, root, config, entry, 'veraltet')).toBe(false)
  expect(await store.begin(state, root, config, entry, current!.hash)).toBe(true)
  expect((await view()).original?.hash).toBe(current?.hash)
})
it('datiert bei einem Altticket mit abgehakten Kriterien nichts zurück', async () => {
  const store = setup()
  await store.capture(root, root, changed)
  expect(store.read(root, entry)).toBeNull()
})

it('meldet eine abgeschwächte Prüfung und ordnet sie beim Umsortieren ihrem Kriterium zu', async () => {
  const store = setup()
  await store.capture(root, root, original)
  const plan = readCheckPlan('critical · PIN · manual')!
  const before = { ...store.read(root, entry)!, sources: [], plans: [plan, null] }
  const after = { ...before, plans: [readCheckPlan('standard · PIN · workflow:test@v1')!, null] }
  expect(compareAssignment(before, after)).toMatchObject([{ field: 'plan/Login', kind: 'changed' }])
  expect(compareAssignment(before, { ...before, criteria: ['Logout', 'Login'], plans: [null, plan] })).toEqual([])
})

it('sichert den Auftrag auch nach einer Planungssession in der eigenen Bereit-Spalte', async () => {
  const text = fixture.original.replace(
    'references:',
    'stage: geplant\nsessions: ["00000000-0000-4000-8000-000000000001"]\nreferences:'
  )
  const store = setup(text)
  const state = { readWorkflow: createWorkflowReader(), serially: createSerially() }
  const plan = { ...config, mapping: { ...config.mapping, 'ready-for-agent': 'geplant' } }
  expect(ticket(text).sessions).toHaveLength(1)
  expect(await store.begin(state, root, plan, entry, ticket(text).hash)).toBe(true)
  expect(store.read(root, entry)?.hash).toBe(ticket(text).hash)
})
it('entfernt beim Sichern Aufträge älter als ein halbes Jahr und die ältesten über der Größengrenze', () => {
  const now = 400 * 86_400_000
  const day = 86_400_000
  const entries = {
    neu: { startedAt: now },
    gestern: { startedAt: now - day },
    alt: { startedAt: now - 200 * day },
    fremd: { anders: true }
  }
  expect(Object.keys(prunedAssignments(entries, 'neu', now)).sort()).toEqual(['fremd', 'gestern', 'neu'])
  const big = 'x'.repeat(20_000_000)
  const large = {
    neu: { startedAt: now, big },
    vorher: { startedAt: now - day, big },
    kurz: { startedAt: now - 2 * day }
  }
  expect(Object.keys(prunedAssignments(large, 'neu', now)).sort()).toEqual(['kurz', 'neu'])
})

import { expect, it } from 'vitest'
import { routeHarness } from '@tests/support/route-harness'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakePage } from '@tests/fakes/connection'
import { absolutePath } from '@src/shared/brands'
import { workflows } from '@src/shared/contract/workflows'
import { routeWorkflows } from '@src/main/ipc/routes/workflows'
import { windowConnectionId, type WindowConnection as Page } from '@src/main/ports/connection'

it('bindet die Projektdateien an das anfragende Fenster und prüft das Ergebnis', async () => {
  const files = memoryFiles({ '.minimap/workflows/README.md': 'Dokumentation' })
  const registry = {
    environmentOf: ({ id }: Pick<Page, 'id'>) =>
      id === windowConnectionId(1) ? { name: 'Projekt', path: absolutePath('/projekt') } : null
  }
  const { call } = routeHarness<Page>((router) => routeWorkflows(router, files, registry))
  const file = 'Test.bpmn'
  const definition = { id: 'test', name: 'Test', nodes: [], lanes: [], flows: [] }
  const created = await call(workflows.create, { file, definition }, fakePage(1))
  expect(created).toMatchObject({ file, definition })
  if ('reason' in created) throw new Error(created.reason)
  const base = { file, revision: created.revision }
  expect(await call(workflows.publish, { ...base, version: 'v1' }, fakePage(1))).toMatchObject({ reason: 'invalid' })
  expect(await call(workflows.version, { id: 'test', version: 'v1' }, fakePage(1))).toMatchObject({ reason: 'binding' })
  expect(await call(workflows.rename, { ...base, next: file }, fakePage(1))).toMatchObject({ reason: 'exists' })
  expect(await call(workflows.copy, { ...base, id: 'test', next: file }, fakePage(1))).toMatchObject({
    reason: 'exists'
  })
  expect(await call(workflows.restore, { ...base, id: 'neu', next: file }, fakePage(1))).toMatchObject({
    reason: 'invalid'
  })
  expect(await call(workflows.save, { ...base, definition }, fakePage(1))).toMatchObject({ file })
  expect(await call(workflows.archive, { ...base, archived: true }, fakePage(1))).toMatchObject({ file })
  expect(await call(workflows.remove, base, fakePage(1))).toMatchObject({ reason: 'changed' })
  expect(await call(workflows.list, undefined, fakePage(1))).toMatchObject({ items: [{ file, id: 'test' }] })
  await expect(call(workflows.open, { file }, fakePage(2))).rejects.toThrow()
})

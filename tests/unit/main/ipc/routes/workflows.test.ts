import { describe, expect, it } from 'vitest'
import { routeHarness } from '@tests/support/route-harness'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakePage } from '@tests/fakes/connection'
import { absolutePath } from '@src/shared/brands'
import { workflows } from '@src/shared/contract/workflows'
import { routeWorkflows } from '@src/main/ipc/routes/workflows'
import { createSerially } from '@src/shared/util/serially'
import { windowConnectionId, type WindowConnection as Page } from '@src/main/ports/connection'
import lang from '@fixtures/workflows/skill/lang/definition.json'
import * as v from 'valibot'
import { workflowDefinitionSchema } from '@src/shared/workflows/model'

it('bindet die Projektdateien an das anfragende Fenster und prüft das Ergebnis', async () => {
  const files = memoryFiles({ '.minimap/workflows/README.md': 'Dokumentation' })
  const registry = {
    environmentOf: ({ id }: Pick<Page, 'id'>) =>
      id === windowConnectionId(1) ? { name: 'Projekt', path: absolutePath('/projekt') } : null
  }
  const { call } = routeHarness<Page>((router) => routeWorkflows(router, files, registry, createSerially()))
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

describe('Skills (workflows/31)', () => {
  const registry = {
    environmentOf: ({ id }: Pick<Page, 'id'>) =>
      id === windowConnectionId(1) ? { name: 'Projekt', path: absolutePath('/projekt') } : null
  }

  it('Schreiben wartet in der Warteschlange des Projekts, die auch die Einrichtung nimmt', async () => {
    const files = memoryFiles({})
    const serially = createSerially()
    const { call } = routeHarness<Page>((router) => routeWorkflows(router, files, registry, serially))
    let release = () => {}
    let released = false
    const blocker = serially('/projekt', () => new Promise<void>((resolve) => (release = resolve)))
    const command = {
      id: 'wf-lang',
      version: '3',
      replace: false,
      targets: [{ target: 'agents' as const, token: 'x' }]
    }
    const writing = call(workflows.skillWrite, command, fakePage(1)).then((result) => ({ result, released }))
    await new Promise((resolve) => setTimeout(resolve, 10))
    released = true
    release()
    await blocker
    expect(await writing).toEqual({ result: { reason: 'not-published' }, released: true })
  })

  it('ohne Umgebung folder-not-open, ohne zu lesen oder zu schreiben', async () => {
    const files = memoryFiles({})
    const { call } = routeHarness<Page>((router) => routeWorkflows(router, files, registry, createSerially()))
    const request = { id: 'wf-lang', version: '3' }
    expect(await call(workflows.skillState, request, fakePage(2))).toEqual({ reason: 'folder-not-open' })
    const command = { ...request, replace: false, targets: [{ target: 'agents' as const, token: 'x' }] }
    expect(await call(workflows.skillWrite, command, fakePage(2))).toEqual({ reason: 'folder-not-open' })
    expect(await call(workflows.skillRename, command, fakePage(2))).toEqual({ reason: 'folder-not-open' })
    const removal = { id: 'wf-lang', replace: false, targets: [{ target: 'agents' as const, folder: 'x', token: 'x' }] }
    expect(await call(workflows.skillRemove, removal, fakePage(2))).toEqual({ reason: 'folder-not-open' })
    expect(files.contents().size).toBe(0)
  })

  it('liest die veröffentlichte Fassung, schreibt nach dem Diff und entfernt wieder', async () => {
    const files = memoryFiles({ '.minimap/workflows/README.md': 'Dokumentation' })
    const { call } = routeHarness<Page>((router) => routeWorkflows(router, files, registry, createSerially()))
    const page = fakePage(1)
    const { version: _version, ...draft } = v.parse(workflowDefinitionSchema, lang)
    const created = await call(workflows.create, { file: 'Lang.bpmn', definition: draft }, page)
    if ('reason' in created) throw new Error(created.reason)
    const published = await call(
      workflows.publish,
      { file: 'Lang.bpmn', revision: created.revision, version: '3' },
      page
    )
    expect(published).not.toHaveProperty('reason')
    expect(await call(workflows.skillState, { id: 'wf-lang', version: '9' }, page)).toEqual({
      reason: 'not-published',
      removable: []
    })
    const state = await call(workflows.skillState, { id: 'wf-lang', version: '3' }, page)
    if ('reason' in state) throw new Error(state.reason)
    expect(state.targets.map((target) => target.status.state)).toEqual(['missing', 'missing'])
    const targets = state.targets.map(({ target, token }) => ({ target, token }))
    const written = await call(workflows.skillWrite, { id: 'wf-lang', version: '3', replace: false, targets }, page)
    expect(written).toEqual({
      results: [
        { target: 'claude', ok: true },
        { target: 'agents', ok: true }
      ]
    })
    expect(files.contents().has('.agents/skills/grosses-review/SKILL.md')).toBe(true)
    const again = await call(workflows.skillState, { id: 'wf-lang', version: '3', language: 'de' }, page)
    if ('reason' in again) throw new Error(again.reason)
    expect(again.targets.map((target) => target.status.state)).toEqual(['current', 'current'])
    const removal = again.targets.map(({ target, folder, removeToken }) => ({ target, folder, token: removeToken }))
    expect(await call(workflows.skillRemove, { id: 'wf-lang', replace: false, targets: removal }, page)).toEqual({
      results: [
        { target: 'claude', ok: true },
        { target: 'agents', ok: true }
      ]
    })
    expect([...files.contents().keys()].some((path) => path.includes('/skills/'))).toBe(false)
  })
})

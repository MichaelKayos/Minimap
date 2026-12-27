import { expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { absolutePath } from '@src/shared/brands'
import { outsideImport } from '@src/shared/contract/outside-import'
import { defaultImportOptions, type ImportItem, type ImportState } from '@src/shared/outside-import'
import { routeImports } from '@src/main/ipc/routes/outside-import'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'
import type { WindowConnection } from '@src/main/ports/connection'
import { createImports } from '@src/main/outside-file-sync'
import { ConnectionScope } from '@src/main/page/connection-scope'

const root = absolutePath('/a')
const options = defaultImportOptions()
const item: ImportItem = {
  source: '/b/datei',
  target: 'datei',
  sourceStamp: '1',
  targetStamp: '',
  size: 1,
  directory: false,
  conflict: 'none',
  git: 'unknown',
  sensitive: false,
  status: 'pending'
}
function setup() {
  const scope = new ConnectionScope(vi.fn())
  const state: ImportState = { runs: [], profiles: [], budget: 10 }
  const result = async () => ({ value: true })
  const execute = vi.fn(result)
  const store = {
    state: async () => ({ value: state }),
    progress: () => null,
    execute,
    resume: result,
    undo: result,
    saveProfile: result,
    removeProfile: result,
    setBudget: result,
    dispose: vi.fn()
  }
  const imports = createImports({
    store,
    files: {
      async scan(_env, _paths, _options, _signal, emit) {
        emit([{ ...item }])
        return { value: true }
      },
      async plan(_env, items) {
        return { value: items }
      }
    },
    git: async () => {}
  })
  const session = imports.session(scope, root)
  return { imports, scope, session, execute, state }
}
it('akzeptiert weder Pfade als Scanauftrag noch negative Seiten', () => {
  expect(v.is(outsideImport.scan.input, { paths: ['/b'], options })).toBe(false)
  expect(v.is(outsideImport.page.input, { id: 'id', offset: -1 })).toBe(false)
})
it('bindet die Freigabe an Seite und Ordner und beendet sie beim Neuladen', async () => {
  const { imports, scope, session } = setup()
  const { token } = session.grant(['/b'])
  const scan = { token, options }
  expect(await imports.session(new ConnectionScope(vi.fn()), root).scan(scan)).toEqual({ reason: 'denied' })
  expect(await imports.session(scope, absolutePath('/c')).scan(scan)).toEqual({ reason: 'denied' })
  scope.reload()
  expect(await session.scan(scan)).toEqual({ reason: 'denied' })
})
it('erlaubt nur den zuletzt berechneten Plan und verbraucht ihn einmal', async () => {
  const { session, execute } = setup()
  const scan = { ...session.grant(['/b']), options }
  const old = await session.scan(scan)
  const current = await session.scan(scan)
  if ('reason' in current || 'reason' in old) throw Error()
  expect(session.page({ id: old.value, offset: 0 })).toEqual({ reason: 'expired' })
  const id = current.value
  await vi.waitFor(() =>
    expect(session.page({ id, offset: 0 })).toMatchObject({ value: { items: [item], done: true } })
  )
  const request = { id, decisions: [{ index: 0, choice: 'ask' as const, confirmed: false }] }
  expect(await session.start({ id, decisions: [] })).toEqual({ reason: 'invalid' })
  expect(await session.start(request)).toHaveProperty('value')
  expect(await session.start(request)).toEqual({ reason: 'expired' })
  expect(execute).toHaveBeenCalledTimes(1)
})

it('liest nur die bestätigte Liste aus Dialog, Zwischenablage oder Verlauf', async () => {
  const { imports, scope, state } = setup()
  const page = fakePage(1)
  const registry = { environmentOf: () => ({ name: 'Ordner', path: root }) }
  const message = vi.fn(async () => 0)
  const dialog = { message, chooseImport: async () => ['/auswahl'], chooseFolder: async () => null, fatal: vi.fn() }
  const harness = routeHarness<WindowConnection>((router) =>
    routeImports(router, imports, registry, () => scope, dialog)
  )
  const select = (kind: 'files' | 'paths' | 'repeat') =>
    harness.call(outsideImport.select, { id: 'a', kind, paths: ['/fremd'] }, page)
  expect(await select('paths')).toEqual({ reason: 'cancelled' })
  expect(await select('files')).toMatchObject({ value: { sources: ['/auswahl'] } })
  expect(await select('repeat')).toEqual({ reason: 'missing' })
  state.runs.push({ id: 'a', started: 1, sources: ['/alt'], options, status: 'interrupted', items: [] })
  message.mockResolvedValue(1)
  expect(await select('repeat')).toMatchObject({ value: { sources: ['/alt'] } })
  expect(await select('paths')).toMatchObject({ value: { sources: ['/fremd'] } })
  const control = (action: 'resume' | 'removeProfile' | 'discard' | 'undo' | 'cancel') =>
    harness.call(outsideImport.control, { action, id: 'a' }, page)
  message.mockResolvedValue(0)
  expect(await control('resume')).toEqual({ reason: 'cancelled' })
  expect(await control('discard')).toEqual({ reason: 'expired' })
  expect(await control('cancel')).toEqual({ reason: 'expired' })
  expect(await control('removeProfile')).toEqual({ value: true })
  expect(await control('undo')).toEqual({ value: true })
  message.mockResolvedValue(1)
  expect(await control('resume')).toEqual({ value: true })
})

it('startet keinen Auftrag vor dem Ende der Vorschau oder nach einer neuen Freigabe', async () => {
  const { session, execute } = setup()
  const scan = session.scan({ ...session.grant(['/b']), options })
  if ('reason' in scan) throw Error()
  const id = scan.value
  const request = { id, decisions: [{ index: 0, choice: 'ask' as const, confirmed: false }] }
  expect(await session.start(request)).toEqual({ reason: 'invalid' })
  await vi.waitFor(() => expect(session.page({ id, offset: 0 })).toMatchObject({ value: { done: true } }))
  const pending = session.start(request)
  session.grant(['/c'])
  expect(await pending).toEqual({ reason: 'expired' })
  expect(execute).not.toHaveBeenCalled()
})

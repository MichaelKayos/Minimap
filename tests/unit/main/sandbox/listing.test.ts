// ADR 0048: Alle Sandboxes des Profils, wie sie im Sandbox-Ordner liegen.
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import type { AbsolutePath } from '@src/shared/brands'
import { deletionIn, marked, tempPlace } from './deletion.testutil'

let root: AbsolutePath
let clean: () => Promise<void>
beforeEach(async () => {
  ;({ root, clean } = await tempPlace())
})
afterEach(() => clean())

it('nennt jede Sandbox des Profils mit ihrer Markierung', async () => {
  await marked(join(root, 'sandbox-abc234'), 'abc234')
  await mkdir(join(root, 'sandbox-abc234.worktrees'))
  await marked(join(root, 'sandbox-abc235'), 'abc235', 'anderes')
  await marked(join(root, '.loeschen-abc236'), 'abc236')
  await marked(join(root, '.anlegen-abc237', 'sandbox-abc237'), 'abc237')
  await mkdir(join(root, 'ohne-markierung'))
  const found = await deletionIn(root).all()
  expect(found).toEqual([{ path: join(root, 'sandbox-abc234'), marker: expect.objectContaining({ id: 'abc234' }) }])
})

it('ist leer, solange es den Sandbox-Ordner nicht gibt', async () => {
  expect(await deletionIn(root).all()).toEqual([])
})

it('ist leer, wenn sich der Sandbox-Ordner nicht lesen lässt', async () => {
  await marked(join(root, 'sandbox-abc234'), 'abc234')
  const target = deletionIn(root, { folders: { names: async () => ({ reason: 'denied' }) } })
  expect(await target.all()).toEqual([])
})

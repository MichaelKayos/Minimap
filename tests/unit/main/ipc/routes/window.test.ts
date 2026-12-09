import type { WebContents } from 'electron'
import { expect, it, vi } from 'vitest'
import { Failed } from '../../../../../src/shared/failure'
import { environmentPathOf } from '../../../../../src/main/ipc/routes/window'

vi.mock('../../../../../src/main/window-registry', () => ({ windowRegistry: () => ({ environmentOf: () => null }) }))
vi.mock('../../../../../src/main/ipc/publish', () => ({ publish: vi.fn() }))

it('wirft „gone“ mit Text aus dem Katalog, wenn das Fenster keinen Ordner zeigt (Feinschliff 17)', () => {
  const thrown = (() => {
    try {
      environmentPathOf({} as WebContents)
    } catch (error) {
      return error
    }
  })()
  expect(thrown).toBeInstanceOf(Failed)
  expect((thrown as Failed).failure).toEqual({ kind: 'gone', message: 'Dieses Fenster zeigt keinen Ordner.' })
})

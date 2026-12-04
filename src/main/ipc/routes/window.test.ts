import type { WebContents } from 'electron'
import { expect, it, vi } from 'vitest'
import { Failed } from '../../../shared/failure'
import { environmentPathOf } from './window'

vi.mock('../../windows', () => ({ environmentOf: () => undefined }))
vi.mock('../publish', () => ({ publish: vi.fn() }))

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

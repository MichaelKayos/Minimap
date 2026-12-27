import { expect, it } from 'vitest'
import { orUnsaved } from '@src/renderer/src/util/or-unsaved'

it('gibt die Antwort unverändert weiter, auch einen Grund', async () => {
  expect(await orUnsaved(async () => ({ saved: true }))).toEqual({ saved: true })
  expect(await orUnsaved(async () => ({ reason: 'value-invalid' }))).toEqual({ reason: 'value-invalid' })
})

it('macht aus einer Ausnahme unsaved, ob sofort geworfen oder abgelehnt', async () => {
  const gone = () => {
    throw new Error('weg')
  }
  expect(await orUnsaved(gone)).toEqual({ reason: 'unsaved' })
  expect(await orUnsaved(async () => gone())).toEqual({ reason: 'unsaved' })
})

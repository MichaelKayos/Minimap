import { expect, it } from 'vitest'
import { selectModel, canApprove } from '@src/renderer/src/sessions/native-options'

const model = { id: 'g2', efforts: ['low', 'high'], defaultEffort: 'high' }
it.each([
  ['low', 'high', 'low', false],
  ['medium', 'high', 'high', true],
  ['medium', null, null, true],
  [null, null, null, false]
] as const)('wechselt von %s auf die bestätigte Stufe %s', (effort, defaultEffort, expected, adjusted) => {
  expect(selectModel({ ...model, defaultEffort }, effort)).toEqual({ model: 'g2', effort: expected, adjusted })
})
it('sperrt Freigaben ohne bestätigte Grenzen und getrennte Anfragen', () => {
  const data = {
    version: '1',
    profiles: ['approval' as const],
    models: [model],
    features: { sandbox: 'confirmed' as const, 'file-approval': 'confirmed' as const }
  }
  expect(canApprove(data)).toBe(false)
  expect(canApprove({ ...data, features: { ...data.features, 'command-approval': 'confirmed' } })).toBe(true)
})

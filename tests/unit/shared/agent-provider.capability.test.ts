/** Die Rangfolge der Berechtigungsprofile neben ihrem Schema (cli-aufrufe/51). */
import { expect, it } from 'vitest'
import { capabilityProfileSchema, coversCapability, type CapabilityProfile } from '@src/shared/agent-provider'

it('jedes Profil deckt sich und die engeren, keines ein weiteres', () => {
  const order = capabilityProfileSchema.options
  order.forEach((have, at) => order.forEach((need, to) => expect(coversCapability(have, need)).toBe(at >= to)))
})

it('ein unbekanntes Profil deckt nichts und ist nicht gedeckt', () => {
  const foreign = 'root' as CapabilityProfile
  expect(coversCapability(foreign, 'read-only')).toBe(false)
  expect(coversCapability('full', foreign)).toBe(false)
})

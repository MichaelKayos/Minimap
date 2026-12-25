/** Wann die Checks einer Plattform als bestanden gelten (azure-devops/07), für GitHub und Azure DevOps gleich. */
import { expect, it } from 'vitest'
import { allPassed, platformCheckSchema, type PlatformCheck } from '@src/shared/pr-checks'

const check = (state: PlatformCheck['state']): PlatformCheck => ({ name: 'CI', state })

it('gilt ohne Checks nicht als bestanden, auch wenn keiner anwendbar ist', () => {
  expect(allPassed([])).toBe(false)
  expect(allPassed([check('not-applicable')])).toBe(false)
})
it('gilt nur, wenn alle bestanden sind; nicht Anwendbares zählt nicht mit', () => {
  expect(allPassed([check('passed'), check('not-applicable')])).toBe(true)
  for (const state of platformCheckSchema.entries.state.options)
    if (state !== 'passed' && state !== 'not-applicable') expect(allPassed([check('passed'), check(state)])).toBe(false)
})

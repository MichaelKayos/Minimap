import { CALL_REFUSALS } from '@src/shared/cli-calls/types'
import { expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import { failureHint, recovery } from '@src/renderer/src/sessions/provider-diagnostics'

it.each(CALL_REFUSALS)('nennt %s im Chat jedes Anbieters mit seinem Wort (cli-aufrufe/53)', (reason) => {
  for (const language of ['de', 'en'] as const) {
    const texts = messagesFor(language)
    for (const provider of ['claude', 'codex', 'gemini'])
      expect(failureHint(texts, provider, reason)).toBe(texts.failures.refusals[reason])
  }
})

it('lässt andere Gründe beim allgemeinen Text', () => {
  expect(failureHint(messagesFor('de'), 'codex', 'failed')).toBeUndefined()
  expect(recovery('program-incompatible')).toBe('incompatible')
})

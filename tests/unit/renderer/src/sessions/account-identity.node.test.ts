import { expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import { providerIcon, providerName, providerShortName } from '@src/renderer/src/sessions/session-identity'
import { startReasonWord } from '@src/renderer/src/sessions/native-start-reason'
import { waitingWord } from '@src/renderer/src/sessions/status'
import { ACCOUNT_STOPS } from '@src/shared/cli-calls/types'

const further = 'claude:8d5f3b8e-6a3c-4f43-9d0b-0f6f8f5a1c11'
const de = messagesFor('de')

it('zeigt für ein weiteres Konto Name und Zeichen von Claude, nie seine Kennung', () => {
  const words = de.providerSettings
  expect(providerName(further, words)).toBe(words.claude)
  expect(providerShortName(further, words)).toBe(words.claudeShort)
  expect(providerIcon(further).tone).toBe('claude')
})

it.each(ACCOUNT_STOPS)('nennt %s in Worten: am Start und an der Session', (reason) => {
  expect(startReasonWord(reason, de, true)).toBe(de.failures.refusals[reason])
  expect(waitingWord({ status: 'needs-you', waitingFor: reason })).toBe(de.status.waitingFor[reason])
})

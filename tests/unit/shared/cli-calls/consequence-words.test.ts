/** Q48: Die Folge einer Lockerung steht als kurzes Wort, nie als Satz (de und en). */
import { expect, it } from 'vitest'
import { cliCallMessages } from '@src/shared/i18n/cli-calls'

it('jede Folge ist eine Wortgruppe ohne Satzzeichen, höchstens drei Wörter', () => {
  for (const { cliCalls } of Object.values(cliCallMessages))
    for (const word of [...Object.values(cliCalls.view.consequences), ...Object.values(cliCalls.loosens)]) {
      expect(word).not.toMatch(/[.:!?]/)
      expect(word.split(' ').length).toBeLessThanOrEqual(3)
    }
})

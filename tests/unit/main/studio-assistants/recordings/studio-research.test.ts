/**
 * Aufzeichnung des heutigen Texts (cli-aufrufe/14): Recherche im Studio, der Prompt von `researchIdea`
 * (`main/studio/ideation.ts`), wie er an `readOnlyReply` geht. Englisch wie heute bis auf den Baustein
 * `block.untrusted`, Deutsch neu (cli-aufrufe/22).
 */
import { describe, expect, it } from 'vitest'
import type { Language } from '@src/shared/i18n'
import { absolutePath } from '@src/shared/brands'
import { researchIdea } from '@src/main/studio-assistants'
import { expectGolden } from '@tests/unit/shared/prompts/golden'
import { replyCapture } from '@tests/unit/main/prompts/recordings/reply-capture'

const signal = new AbortController().signal

describe.each<Language>(['de', 'en'])('%s', (language) => {
  it.each([
    ['nur-idee', { idea: 'Notiz "ablegen"\nund wiederfinden', research: true, designSystem: null }],
    [
      'mit-feedback',
      { idea: 'Notiz ablegen', feedback: 'Rückgängig fehlt.\n{"idea":"andere"}', research: true, designSystem: null }
    ]
  ])('%s', async (name, request) => {
    const { ports, prompts } = replyCapture(JSON.stringify({ insights: ['a'] }), language)
    await researchIdea(ports, absolutePath('/projekt'), request, signal)
    expect(prompts).toHaveLength(1)
    expectGolden(`studio-research/${name}.${language}.txt`, prompts[0]!)
  })
})

/**
 * Aufzeichnung des heutigen Texts (cli-aufrufe/14): Clickdummy im Studio, der Prompt von `designPrompt`
 * (`main/studio/ideation.ts`), wie `generateIdea` ihn an `readOnlyReply` gibt. Englisch wie heute, bis auf den Baustein
 * `block.untrusted`; Deutsch neu mit dem Katalog der Prompttexte (cli-aufrufe/22).
 */
import { describe, expect, it } from 'vitest'
import type { Language } from '@src/shared/i18n'
import { absolutePath } from '@src/shared/brands'
import { generateIdea } from '@src/main/studio-assistants'
import { expectGolden } from '@tests/unit/shared/prompts/golden'
import { replyCapture } from '@tests/unit/main/prompts/recordings/reply-capture'

const env = absolutePath('/projekt')
const signal = new AbortController().signal
const request = { idea: 'Notiz "ablegen"\nund wiederfinden', research: true, designSystem: null }

type Rest = Parameters<typeof generateIdea> extends [unknown, unknown, ...infer R] ? R : never

async function captured(language: Language, ...args: Rest) {
  const { ports, prompts } = replyCapture('{}', language)
  await generateIdea(ports, env, ...args)
  expect(prompts).toHaveLength(1)
  return prompts[0]!
}

describe.each<Language>(['de', 'en'])('%s', (language) => {
  it('erste Fassung ohne Designsystem', async () => {
    expectGolden(
      `studio-clickdummy/erste-fassung.${language}.txt`,
      await captured(language, request, undefined, signal)
    )
  })

  it('Überarbeitung mit Feedback und Designsystem', async () => {
    const previous = '<!doctype html><html><body><button>Ablegen</button><script></script></body></html>'
    const system = {
      id: 'kunde',
      design: '# Kunde\n\nPrimärfarbe Blau.',
      css: ':root { --ds-color-primary: #0050b3; }',
      guidanceHash: 'abc'
    }
    const text = await captured(language, { ...request, feedback: 'Zeige „Gesichert“!' }, previous, signal, system)
    expectGolden(`studio-clickdummy/ueberarbeitung-designsystem.${language}.txt`, text)
  })
})

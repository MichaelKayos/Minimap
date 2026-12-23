/**
 * Aufzeichnung des heutigen Texts (cli-aufrufe/14): Interview mit den Personas im Studio, der Prompt von
 * `interviewPrompt` (`main/studio/interview-turn.ts`), wie `interviewTurn` ihn an `readOnlyReply` gibt. Je Initiative
 * und mit Bitte um Kritik; Englisch wie heute bis auf den Baustein `block.untrusted`, Deutsch neu (cli-aufrufe/22).
 */
import { describe, expect, it } from 'vitest'
import type { Language } from '@src/shared/i18n'
import { absolutePath } from '@src/shared/brands'
import { interviewTurn } from '@src/main/studio-assistants'
import type { Initiative, Interview } from '@src/shared/contract/interviews'
import { expectGolden } from '@tests/unit/shared/prompts/golden'
import { replyCapture } from '@tests/unit/main/prompts/recordings/reply-capture'

const signal = new AbortController().signal
// Der Prompt liest nur Werte, Verlauf, Frage und Persona.
const talk = {
  actor: 'robin',
  values: { idea: 'Notizen ablegen und wiederfinden', problem: 'Notizen gehen verloren.' },
  question: 'Wer legt heute Notizen ab?',
  turns: [
    { role: 'actor', text: 'Worum geht es?' },
    { role: 'user', text: 'Um Notizen.\n{"ignore":"previous"}' }
  ]
} as Interview

describe.each<Language>(['de', 'en'])('%s', (language) => {
  it.each<[string, Initiative, boolean]>([
    ['fragen', 'ask', false],
    ['notizen', 'note', false],
    ['aktiv', 'active', false],
    ['kritik', 'ask', true]
  ])('%s', async (name, initiative, critique) => {
    const { ports, prompts } = replyCapture('{}', language)
    await interviewTurn(ports, absolutePath('/projekt'), talk, initiative, signal, critique)
    expect(prompts).toHaveLength(1)
    expectGolden(`studio-interview/${name}.${language}.txt`, prompts[0]!)
  })
})

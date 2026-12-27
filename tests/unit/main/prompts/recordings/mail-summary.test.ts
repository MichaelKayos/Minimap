/**
 * Aufzeichnung des heutigen Texts (cli-aufrufe/14): Rat und Mail der nativen Sessions (`main/sessions/mail-journal.ts`).
 * - `question`: die Frage an ein Ziel, Herkunft als JSON, Rolle oder Anweisung eines neuen Ziels, Text; ohne
 *   eigenen Wortlaut, darum nur `.en`.
 * - `synthesis`: die Zusammenfassung mit `mail.summary` aus dem Katalog der Prompttexte je Sprache (cli-aufrufe/22,
 *   vorher `nativeMail.summaryPrompt` im Katalog der UI, gleicher Wortlaut) und den Antworten als JSON (Antwort je
 *   Stimme auf 3 600 Zeichen gekürzt). Der wörtliche Test der Zusammenfassung, den 22 verlangt.
 */
import { it } from 'vitest'
import { parse } from 'valibot'
import { question, synthesis } from '@src/main/sessions/mail-journal'
import { mailJob } from '@src/shared/sessions/native-mail'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { expectGolden } from '@tests/unit/shared/prompts/golden'

const ids = {
  job: '0b6f3c1e-6a43-4b8e-9d1b-1f2a3b4c5d6e',
  first: '1c7a4d2f-7b54-4c9f-8e2c-2a3b4c5d6e7f',
  second: '2d8b5e3a-8c65-4daf-9f3d-3b4c5d6e7f80',
  summary: '3e9c6f4b-9d76-4eb0-8a4e-4c5d6e7f8091',
  session: '8205d849-41ed-46ae-b51c-d64d21359215'
}

const job = parse(mailJob, {
  id: ids.job,
  sessionId: ids.session,
  name: 'Planung',
  actor: 'human',
  text: 'Welche Risiken siehst du im Plan?',
  created: 1,
  voices: [
    {
      messageId: ids.first,
      target: { kind: 'session', sessionId: ids.session },
      name: 'Architektur',
      status: 'answered',
      answer: 'Die Migration ist zu groß. '.repeat(160),
      attempt: 0
    },
    {
      messageId: ids.second,
      target: {
        kind: 'new',
        name: 'Tests',
        providerId: 'claude',
        accountId: 'local',
        folder: 'projekt',
        model: 'default',
        instructions: 'Du prüfst nur die Tests.',
        role: 'Prüferin'
      },
      name: 'Tests',
      status: 'answered',
      answer: 'Die wörtlichen Tests fehlen.',
      attempt: 0
    }
  ],
  summaries: [{ id: ids.summary, status: 'waiting', included: [ids.first] }]
})

it('Frage an eine bestehende Session', () => {
  expectGolden('mail-summary/frage-session.en.txt', question(job, job.voices[0]!))
})

it('Frage an ein neues Ziel mit Anweisung', () => {
  expectGolden('mail-summary/frage-neu.en.txt', question(job, job.voices[1]!))
})

it.each(['de', 'en'] as const)('Zusammenfassung mit einer nicht aufgenommenen Stimme (%s)', (language) => {
  expectGolden(
    `mail-summary/zusammenfassung.${language}.txt`,
    synthesis(job, job.summaries[0]!, catalogueTexts(language))
  )
})

/**
 * Aufzeichnung des heutigen Texts (cli-aufrufe/14): der alte Prompt der Inbox ohne `schemaVersion: 2`
 * (`turnPrompt` in `agent-inbox/delivery-policy.ts`): Rolle, Auftrag mit Verweisen als Pfaden, Verlauf. Nur Englisch.
 */
import { it } from 'vitest'
import { turnPrompt } from '@src/main/agent-inbox/delivery-policy'
import { message, snapshot } from '@tests/fakes/inbox-snapshot'
import { expectGolden } from '@tests/unit/shared/prompts/golden'

it('Auftrag mit Verweisen und Verlauf', () => {
  const earlier = message(1, { body: 'Erste Frage.' })
  const reply = message(2, { from: 'agent:architekt', to: ['human:owner'], body: 'Ich sehe nach.' })
  const assignment = message(3, {
    body: 'Prüfe die Anmeldung.',
    references: [
      { kind: 'ticket', path: '.scratch/anmeldung/issues/01-login.md' },
      { kind: 'epic', id: 'konto' }
    ]
  })
  const scan = snapshot([earlier, reply, assignment])
  const thread = scan.threads[0]!
  const history = thread.messages.map(({ id, fingerprint }) => ({ id, fingerprint }))
  expectGolden(
    'inbox-legacy/auftrag.en.txt',
    turnPrompt(scan.profiles[0]!, thread, assignment, history, 'Vorlage: Antworte knapp.')
  )
})

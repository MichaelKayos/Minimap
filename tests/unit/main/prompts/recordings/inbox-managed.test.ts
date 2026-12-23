/**
 * Aufzeichnung des heutigen Texts (cli-aufrufe/14): Zustellung der Inbox an einen Agenten mit verwaltetem Kontext
 * (`managedPrompt` in `agent-inbox/managed-context.ts`, über `turnPrompt` bei `schemaVersion: 2`). Nur Englisch.
 */
import { it } from 'vitest'
import { turnPrompt } from '@src/main/agent-inbox/delivery-policy'
import { message, snapshot } from '@tests/fakes/inbox-snapshot'
import { expectGolden } from '@tests/unit/shared/prompts/golden'

function prompt(continuation?: 'all') {
  const parent = message(1, { body: 'Elternfrage: Wie heißt die Funktion?' })
  const other = message(2, { to: ['agent:tester'], body: 'Fremde Nachricht' })
  const earlier = message(3, { from: 'agent:architekt', to: ['human:owner'], body: 'Ich sehe nach.' })
  const assignment = message(4, {
    schemaVersion: 2,
    kind: 'assignment',
    replyTo: parent.id,
    body: 'Prüfe die Anmeldung und berichte.',
    references: [
      { kind: 'ticket', path: '.scratch/anmeldung/issues/01-login.md' },
      { kind: 'epic', id: 'konto' }
    ],
    context: { branch: 'feature/anmeldung', artifacts: ['src/login.ts'] },
    question: { reason: 'Vor dem Merge', priority: 'normal', options: [] },
    ...(continuation && { continuation })
  })
  const scan = snapshot([parent, other, earlier, assignment])
  const thread = scan.threads[0]!
  const history = thread.messages.slice(0, -1).map(({ id, fingerprint }) => ({ id, fingerprint }))
  return turnPrompt(scan.profiles[0]!, thread, assignment, history, 'Vorlage: Antworte knapp.')
}

it('Auftrag mit Verweisen, Elternnachricht und Verlauf', () => {
  expectGolden('inbox-managed/auftrag.en.txt', prompt())
})

it('mit paralleler Delegation', () => {
  expectGolden('inbox-managed/delegation.en.txt', prompt('all'))
})

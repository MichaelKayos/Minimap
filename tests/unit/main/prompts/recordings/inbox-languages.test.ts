/**
 * Die Inbox in beiden Sprachen (cli-aufrufe/18, P2, Q14): Rahmen und Abschnittsnamen kommen aus dem Katalog in der
 * Sprache der App (`createPrompts`). Englisch ist dieselbe Aufzeichnung wie vor dem Umzug (cli-aufrufe/14 und
 * `inbox-sections.test.ts`); Deutsch ist neu.
 */
import { jsonCallFiles } from '@src/main/adapters/app-data/call-files'
import { describe, it } from 'vitest'
import { turnPrompt } from '@src/main/agent-inbox/delivery-policy'
import { createPrompts } from '@src/main/prompts'
import { LANGUAGES, type Language } from '@src/shared/i18n'
import type { InboxMessage } from '@src/shared/agent-inbox/model'
import { message, snapshot } from '@tests/fakes/inbox-snapshot'
import { expectGolden } from '@tests/unit/shared/prompts/golden'

function textIn(language: Language) {
  const appData = { read: () => ({ ok: true as const, value: {} }), update: () => ({ ok: true as const }) }
  const prompts = createPrompts({
    file: jsonCallFiles(appData).prompts,
    language: () => language,
    log: { info: () => {}, warn: () => {} }
  })
  return (id: Parameters<typeof prompts.filled>[0]) => prompts.filled(id)
}

const template = 'Vorlage: Antworte knapp.'
const references: InboxMessage['references'] = [
  { kind: 'ticket', path: '.scratch/anmeldung/issues/01-login.md' },
  { kind: 'epic', id: 'konto' }
]

function legacyAssignment(language: Language) {
  const earlier = message(1, { body: 'Erste Frage.' })
  const reply = message(2, { from: 'agent:architekt', to: ['human:owner'], body: 'Ich sehe nach.' })
  const assignment = message(3, { body: 'Prüfe die Anmeldung.', references })
  const scan = snapshot([earlier, reply, assignment])
  const thread = scan.threads[0]!
  const history = thread.messages.map(({ id, fingerprint }) => ({ id, fingerprint }))
  return turnPrompt(scan.profiles[0]!, thread, assignment, history, template, textIn(language))
}

function managedAssignment(language: Language, continuation?: 'all') {
  const parent = message(1, { body: 'Elternfrage: Wie heißt die Funktion?' })
  const other = message(2, { to: ['agent:tester'], body: 'Fremde Nachricht' })
  const earlier = message(3, { from: 'agent:architekt', to: ['human:owner'], body: 'Ich sehe nach.' })
  const assignment = message(4, {
    schemaVersion: 2,
    kind: 'assignment',
    replyTo: parent.id,
    body: 'Prüfe die Anmeldung und berichte.',
    references,
    context: { branch: 'feature/anmeldung', artifacts: ['src/login.ts'] },
    question: { reason: 'Vor dem Merge', priority: 'normal', options: [] },
    ...(continuation && { continuation })
  })
  const scan = snapshot([parent, other, earlier, assignment])
  const thread = scan.threads[0]!
  const history = thread.messages.slice(0, -1).map(({ id, fingerprint }) => ({ id, fingerprint }))
  return turnPrompt(scan.profiles[0]!, thread, assignment, history, template, textIn(language))
}

function plain(language: Language, schemaVersion?: 2) {
  const assignment = message(1, {
    body: 'Prüfe die Anmeldung.',
    ...(schemaVersion && { schemaVersion, kind: 'assignment' as const })
  })
  const scan = snapshot([assignment])
  const history = schemaVersion ? [] : [{ id: assignment.id, fingerprint: assignment.fingerprint }]
  return turnPrompt(scan.profiles[0]!, scan.threads[0]!, assignment, history, undefined, textIn(language))
}

describe.each(LANGUAGES)('Inbox in %s', (language) => {
  it('alter Weg: Auftrag mit Verweisen und Verlauf', () => {
    expectGolden(`inbox-legacy/auftrag.${language}.txt`, legacyAssignment(language))
  })

  it('alter Weg ohne Vorlage und Verweise', () => {
    expectGolden(`inbox-legacy/schlicht.${language}.txt`, plain(language))
  })

  it('verwaltet: Auftrag mit Verweisen, Elternnachricht und Verlauf', () => {
    expectGolden(`inbox-managed/auftrag.${language}.txt`, managedAssignment(language))
  })

  it('verwaltet mit paralleler Delegation', () => {
    expectGolden(`inbox-managed/delegation.${language}.txt`, managedAssignment(language, 'all'))
  })

  it('verwaltet ohne Vorlage, Elternnachricht und Verlauf', () => {
    expectGolden(`inbox-managed/schlicht.${language}.txt`, plain(language, 2))
  })
})

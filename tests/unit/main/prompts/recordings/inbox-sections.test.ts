/**
 * Aufzeichnung der Inbox ohne die freien Abschnitte (cli-aufrufe/18): ohne Vorlage, ohne Verweise, ohne
 * Elternnachricht und Verlauf, mit leerer Rolle. Aufgenommen mit dem Code vor dem Umzug in den Katalog; so zeigt sich,
 * dass kein Abschnitt eine leere Zeile hinterlässt.
 */
import { it } from 'vitest'
import { turnPrompt } from '@src/main/agent-inbox/delivery-policy'
import { message, snapshot } from '@tests/fakes/inbox-snapshot'
import { expectGolden } from '@tests/unit/shared/prompts/golden'

function legacy(body?: string) {
  const assignment = message(1, { body: 'Prüfe die Anmeldung.' })
  const scan = snapshot([assignment])
  const thread = scan.threads[0]!
  const profile = { ...scan.profiles[0]!, ...(body !== undefined && { body }) }
  return turnPrompt(profile, thread, assignment, [{ id: assignment.id, fingerprint: assignment.fingerprint }])
}

function managed(body?: string) {
  const assignment = message(1, { schemaVersion: 2, kind: 'assignment', body: 'Prüfe die Anmeldung.' })
  const scan = snapshot([assignment])
  const profile = { ...scan.profiles[0]!, ...(body !== undefined && { body }) }
  return turnPrompt(profile, scan.threads[0]!, assignment, [])
}

it('alter Weg ohne Vorlage und Verweise', () => {
  expectGolden('inbox-legacy/schlicht.en.txt', legacy())
})

it('alter Weg mit leerer Rolle', () => {
  expectGolden('inbox-legacy/ohne-rolle.en.txt', legacy(''))
})

it('verwaltet ohne Vorlage, Elternnachricht und Verlauf', () => {
  expectGolden('inbox-managed/schlicht.en.txt', managed())
})

it('verwaltet mit leerer Rolle', () => {
  expectGolden('inbox-managed/ohne-rolle.en.txt', managed(''))
})

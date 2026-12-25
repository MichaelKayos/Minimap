/**
 * Wörtlicher Text eines Gedankens des mitgelieferten Agenten (agents-actors-and-personas/71): mit Ansicht und Verlauf in
 * einer neuen Session, und nur mit der Nachricht. Platzhalter und Anweisungen in den Daten bleiben Text.
 */
import { it } from 'vitest'
import { thoughtPrompt } from '@src/shared/prompts/agent-thought'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { expectGolden } from '@tests/unit/shared/prompts/golden'

const full = {
  message: 'Welches Ticket ist offen? {{message}}',
  view: 'Der Nutzer sieht gerade in Minimap:\nBoard · agents',
  history: [{ message: 'Was sehe ich?', reply: 'Das Board „agents“.' }]
}

it.each(['de', 'en'] as const)('Gedanke mit Ansicht und Verlauf (%s)', (language) => {
  expectGolden(`agent-thought/mit-ansicht.${language}.txt`, thoughtPrompt(full, catalogueTexts(language)))
})

it('Gedanke nur mit der Nachricht', () => {
  expectGolden(
    'agent-thought/nur-nachricht.de.txt',
    thoughtPrompt({ message: 'Hallo', history: [] }, catalogueTexts('de'))
  )
})

/**
 * Das Fixture `projekt-aufsetzen` (workflows/29, 34) ist die ausgelieferte Vorlage „Projekt aufsetzen“,
 * veröffentlicht: dieselben Knoten, Flüsse und Bahnen, dazu ID, Fassung und Beschreibung. Ändert sich
 * die Vorlage, schlägt dieser Test an, und das Fixture samt erwartetem Skill zieht nach.
 */
import { expect, it } from 'vitest'
import { de } from '@src/shared/i18n/de'
import { libraryTemplates } from '@src/renderer/src/workflows/library'
import fixture from '@fixtures/workflows/skill/projekt-aufsetzen/definition.json'

it('das Fixture projekt-aufsetzen ist die ausgelieferte Vorlage mit ID, Fassung und Beschreibung', () => {
  const template = libraryTemplates(de.workflows.library).find((doc) => doc.name === 'Projekt aufsetzen')
  if (!template) throw new Error('Vorlage fehlt')
  const { id, version, settings, ...rest } = fixture
  expect({ id, version, settings }).toEqual({
    id: 'wf-projekt-aufsetzen',
    version: '3',
    settings: { description: expect.any(String) }
  })
  const { id: _template, ...shipped } = template
  expect(rest).toEqual(shipped)
})

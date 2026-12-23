import { expect, it } from 'vitest'
import cases from '@fixtures/projektkarte/ideas.json'
import { ideaStatus, readIdea } from '@src/shared/workflow/project-ideas'
import { featureInfo } from '@src/shared/workflow/markdown'

it.each(cases)('leitet aus $written und $closed den Stand $status ab', ({ written, closed, status }) => {
  const idea = readIdea('ideen/01', '**Status:** ' + written)
  expect(ideaStatus(idea, closed)).toBe(status)
})

it('liest Titel und Beschreibung mit Vorgaben bei fehlenden Angaben', () => {
  expect(
    readIdea('ideen/01', '\uFEFF---\r\ntitle: "Suche"\r\ndescription: "Einfach finden"\r\n---\r\n**Status:** verworfen')
  ).toEqual({
    id: 'ideen/01',
    title: 'Suche',
    description: 'Einfach finden',
    status: 'verworfen'
  })
  expect(readIdea('ideen/02', '# Import\n**Status:** unklar')).toEqual({
    id: 'ideen/02',
    title: 'Import',
    description: '',
    status: 'offen'
  })
  expect(readIdea('ideen/03', '').title).toBe('ideen/03')
})

it('erhält mehrere Verweise in beiden Listenformen und entfernt Wiederholungen und fremde Pfade', () => {
  for (const list of ['["ideen/03", "ideen/04", "ideen/03","../privat"]', '\n - ideen/03\n - ideen/04']) {
    expect(featureInfo('a', '---\nideas: ' + list + '\n---\n').ideas).toEqual(['ideen/03', 'ideen/04'])
  }
})

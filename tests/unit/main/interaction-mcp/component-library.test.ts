// Ticket 59: Definitionen eigener Komponenten je Umgebung in den App-Daten. Sichtbar ist nur, was zur Umgebung des
// Aufrufers gehört; jede Lesung prüft neu, ein veränderter Eintrag ist unsichtbar; Versionen sind unveränderlich.
import release from '@fixtures/agent-driven-interactions/components/release-check.json'
import { describe, expect, it } from 'vitest'
import { createComponentLibrary, MAX_COMPONENTS } from '@src/main/interaction-mcp/component-library'
import type { AppFile } from '@src/main/ports/app-data'
import { readDefinition, type ComponentDefinition } from '@src/shared/interactions/components/definition'
import { failingAppData, memoryAppData } from '../../../fakes/app-data'
import { interactionProfileOf } from '@tests/fakes/interaction-profile'

const FILE: AppFile = 'interaction-components.json'
const read = readDefinition(release.definition)
if (!('definition' in read)) throw new Error(read.reason)
const definition: ComponentDefinition = read.definition

const libraryOf = (initial: Partial<Record<AppFile, unknown>> = {}) => {
  const memory = memoryAppData(initial)
  // Zwei Schreibweisen derselben Umgebung gelten gleich, wie `sameFolder` unter Windows.
  const library = createComponentLibrary({
    stored: interactionProfileOf(memory.appData).components,
    sameEnvironment: (stored, asked) => stored.toLowerCase() === asked.toLowerCase()
  })
  return { library, files: memory.files }
}

describe('Komponentenbibliothek (Ticket 59)', () => {
  it('zeigt einer anderen Umgebung nichts, derselben in anderer Schreibweise alles', () => {
    const { library } = libraryOf()
    expect(library.save('C:/Projekt', 'k-1', definition)).toBe(true)
    expect(library.definitionsOf('C:/Anderes')).toEqual([])
    expect(library.definitionsOf('c:/projekt')).toEqual([definition])
    // In der anderen Umgebung ist dieselbe ID frei, ohne Widerspruch.
    expect(library.save('C:/Anderes', 'k-1', { ...definition, title: 'Anders' })).toBe(true)
  })

  it('blendet einen veränderten oder fremden Eintrag aus', () => {
    const { library } = libraryOf({
      [FILE]: {
        environments: {
          '/p': [
            { requestKey: 'k-1', definition: { ...definition, permissions: ['write'] } },
            { requestKey: 'k-2', definition: { ...definition, id: 'ok.one' } },
            'kaputt'
          ]
        }
      }
    })
    expect(library.definitionsOf('/p').map((each) => each.id)).toEqual(['ok.one'])
  })

  it('prüft gegen den Bestand, ohne zu schreiben', () => {
    const { library, files } = libraryOf()
    expect(library.check('/p', definition)).toBe(true)
    expect(files.has(FILE)).toBe(false)
    library.save('/p', 'k-1', definition)
    expect(library.check('/p', definition)).toBe(true)
    expect(library.check('/p', { ...definition, title: 'Neu' })).toEqual({
      reason: 'conflict',
      path: '/definition/version'
    })
  })

  it('nimmt höchstens die Grenze an Definitionen je Umgebung und meldet einen nicht schreibbaren Speicher', () => {
    const full = Array.from({ length: MAX_COMPONENTS }, (_, index) => ({
      requestKey: `k-${index}`,
      definition: { ...definition, version: index + 1 }
    }))
    const { library } = libraryOf({ [FILE]: { environments: { '/p': full } } })
    expect(library.save('/p', 'neu', { ...definition, version: MAX_COMPONENTS + 1 })).toEqual({
      reason: 'limit_exceeded'
    })
    const broken = createComponentLibrary({
      stored: interactionProfileOf(failingAppData({ read: new Error('io'), write: new Error('voll') })).components,
      sameEnvironment: () => true
    })
    expect(broken.save('/p', 'k-1', definition)).toEqual({ reason: 'unavailable' })
    expect(broken.definitionsOf('/p')).toEqual([])
  })
})

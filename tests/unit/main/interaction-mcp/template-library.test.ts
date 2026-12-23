// Ticket 23 (Q41, Q48): Eigene Vorlagen nach Herkunft getrennt. Persönliche gelten in jeder Umgebung, Projektvorlagen
// nur in ihrer, Teamvorlagen liegen im Repository und sind Importe: jede Datei geht bei jedem Lesen durch die Prüfung,
// eine manipulierte steht nur mit ihrem Grund unter `rejected`. Gleiche Namen bekommen eine neue Fassung.
import { describe, expect, it } from 'vitest'
import { createTemplateLibrary } from '@src/main/interaction-mcp/template-library'
import { APP_FILES } from '@src/main/ports/app-data'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import { cleanTemplate } from '@src/shared/interactions/templates/clean'
import type { InteractionTemplate, UserTemplateScope } from '@src/shared/interactions/templates'
import { memoryAppData } from '@tests/fakes/app-data'
import { memoryFiles } from '@tests/fakes/memory-files'
import { opened } from '../../shared/interactions/interactions.testutil'
import { interactionProfileOf } from '@tests/fakes/interaction-profile'

const made = (origin: UserTemplateScope, name: string, version = 1): InteractionTemplate => {
  const template = cleanTemplate(opened(), { origin, name, version })
  if ('reason' in template) throw new Error(template.reason)
  return template
}

function setup(repository: Record<string, string> = {}) {
  const { appData, files: stored } = memoryAppData()
  // Der Fake kennt keine leeren Ordner: Eine Datei ohne JSON hält den Ordner der Teamvorlagen.
  const disk = memoryFiles({ '.minimap/templates/LIESMICH.md': '', ...repository })
  const files: Pick<EnvironmentFiles, 'list' | 'readText' | 'makeFolder' | 'createExclusive' | 'remove'> = {
    list: disk.list.bind(disk),
    readText: disk.readText.bind(disk),
    makeFolder: async () => 'created',
    createExclusive: async (environment, entry, data) => {
      const written = await disk.writeText(environment, entry, String(data), 'absent')
      return 'version' in written ? written : { reason: written.reason === 'exists' ? 'exists' : 'failed' }
    },
    // Löscht wirklich und prüft `expect` wie der Node-Adapter; jeder Aufruf steht in `removed`.
    remove: async (environment, entry, options) => {
      removed.push({ entry, ...(options?.expect && { expect: options.expect }) })
      const read = await disk.readText(environment, entry)
      if ('reason' in read) return { reason: 'missing' }
      if (options?.expect && options.expect.version !== read.version) return { reason: 'changed' }
      ;(disk.contents() as Map<string, Uint8Array>).delete(entry)
      return 'removed'
    }
  }
  const removed: { entry: string; expect?: { version: string } }[] = []
  const library = createTemplateLibrary({
    stored: interactionProfileOf(appData).templates,
    files,
    sameEnvironment: (a, b) => a === b
  })
  return { library, stored, disk, removed }
}

describe('Eigene Vorlagen (Ticket 23)', () => {
  it('trennt persönliche, Projekt- und Teamvorlagen; Projekte sehen nur ihre', async () => {
    const { library, disk } = setup()
    expect(await library.save('/projekt', made('personal', 'Pilot'))).toBe(true)
    expect(await library.save('/projekt', made('project', 'Pilot'))).toBe(true)
    expect(await library.save('/projekt', made('team', 'Pilot'))).toBe(true)
    expect([...disk.contents().keys()]).toContain('.minimap/templates/pilot-v1.json')
    const here = await library.list('/projekt')
    expect(here.templates.map(({ id, origin }) => [id, origin])).toEqual([
      ['personal.pilot', 'personal'],
      ['project.pilot', 'project'],
      ['team.pilot', 'team']
    ])
    // Der Fake hat ein Repository für alle Umgebungen; die Projektvorlage fehlt woanders trotzdem.
    expect((await library.list('/anders')).templates.map(({ id }) => id)).toEqual(['personal.pilot', 'team.pilot'])
  })

  it('eine neue Fassung desselben Namens kommt dazu, die Liste nennt die neueste', async () => {
    const { library } = setup()
    await library.save('/projekt', made('personal', 'Pilot'))
    expect(await library.nextVersion('/projekt', { id: 'personal.pilot', title: 'Pilot' })).toBe(2)
    await library.save('/projekt', made('personal', 'Pilot', 2))
    expect((await library.list('/projekt')).templates.map(({ version }) => version)).toEqual([2])
    expect((await library.versionsOf('/projekt')).map(({ version }) => version)).toEqual([1, 2])
  })

  // I6: Zwei Namen mit derselben ID wären sonst still Fassungen voneinander.
  it('ein anderer Name mit derselben ID ist conflict statt einer neuen Fassung', async () => {
    const { library } = setup()
    await library.save('/projekt', made('personal', 'Pilot'))
    expect(await library.nextVersion('/projekt', { id: 'personal.pilot', title: 'Pilot' })).toBe(2)
    expect(await library.nextVersion('/projekt', { id: 'personal.pilot', title: 'Pilot!' })).toEqual({
      reason: 'conflict',
      path: '/name'
    })
  })

  it('eine Teamdatei überschreibt nie eine vorhandene', async () => {
    const { library } = setup()
    await library.save('/projekt', made('team', 'Pilot'))
    expect(await library.save('/projekt', made('team', 'Pilot'))).toEqual({ reason: 'conflict' })
  })

  it('prüft Importe aus dem Repository bei jedem Lesen und nennt abgewiesene nur mit Grund', async () => {
    const good = JSON.stringify(made('team', 'Pilot'))
    const { library } = setup({
      '.minimap/templates/pilot-v1.json': good,
      '.minimap/templates/kaputt.json': '{ nicht json',
      '.minimap/templates/fremd.json': JSON.stringify({ ...made('team', 'Fremd'), id: 'decision' }),
      '.minimap/templates/custom.json': JSON.stringify({
        ...made('team', 'Seite'),
        content: { type: 'custom', package: 'x', question: { id: 'q', options: [{ id: 'a', label: 'A' }] } }
      }),
      '.minimap/templates/notiz.md': 'kein JSON'
    })
    const listing = await library.list('/projekt')
    expect(listing.templates.map(({ id }) => id)).toEqual(['team.pilot'])
    expect(listing.rejected).toEqual([
      { file: 'custom.json', reason: 'unsupported', path: '/content/type' },
      { file: 'fremd.json', reason: 'invalid_input', path: '/id' },
      { file: 'kaputt.json', reason: 'invalid_input' }
    ])
  })

  it('eine Projektvorlage aus dem Speicher, die nicht mehr besteht, fällt weg', async () => {
    const { library, stored } = setup()
    stored.set(APP_FILES.interactionTemplates, {
      personal: [{ ...made('personal', 'Alt'), content: { type: 'choice' } }],
      projects: {}
    })
    expect((await library.list('/projekt')).templates).toEqual([])
  })

  it('entfernt eine eigene Vorlage mit allen Fassungen', async () => {
    const { library } = setup()
    await library.save('/projekt', made('project', 'Pilot'))
    await library.save('/projekt', made('project', 'Pilot', 2))
    expect(await library.remove('/projekt', 'project.pilot')).toBe(true)
    expect((await library.list('/projekt')).templates).toEqual([])
    expect(await library.remove('/projekt', 'decision')).toEqual({ reason: 'invalid_input', path: '/id' })
  })

  it('entfernt eine Teamvorlage aus genau der gelesenen Datei, auch wenn ihr Name nicht errechnet ist (B24 A)', async () => {
    const { library, disk, removed } = setup({
      '.minimap/templates/review.json': JSON.stringify(made('team', 'Review'))
    })
    expect(await library.remove('/projekt', 'team.review')).toBe(true)
    expect(removed.map(({ entry }) => entry)).toEqual(['.minimap/templates/review.json'])
    expect(removed[0]?.expect?.version).toEqual(expect.any(String))
    expect([...disk.contents().keys()]).not.toContain('.minimap/templates/review.json')
  })

  it('entfernt nie die Datei einer anderen Vorlage, deren Name zur ID passt (B24 B)', async () => {
    const { library, disk } = setup({
      '.minimap/templates/a.json': JSON.stringify(made('team', 'B')),
      '.minimap/templates/b-v1.json': JSON.stringify(made('team', 'C'))
    })
    expect(await library.remove('/projekt', 'team.b')).toBe(true)
    const left = [...disk.contents().keys()]
    expect(left).not.toContain('.minimap/templates/a.json')
    expect(left).toContain('.minimap/templates/b-v1.json')
    expect((await library.list('/projekt')).templates.map(({ id }) => id)).toEqual(['team.c'])
  })
})

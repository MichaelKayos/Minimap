import { describe, expect, it } from 'vitest'
import type { NewTicket } from '@src/shared/workflow/apply-change'
import {
  assignedEpicSpec,
  editedFeatureSpec,
  featureFolderTaken,
  featureShape,
  firstTicketInput,
  imagesValid,
  isFolderName,
  linkedSessionSpec,
  unlinkedSessionSpec,
  newTicketFiles,
  sunsetNote,
  ticketTarget,
  usedNumbers,
  visibleEntries
} from '@src/shared/workflow/write-plan'
import { entryPath } from '@src/shared/brands'
import { sid, sids } from '@tests/fakes/session-id'

/** Fixtures für das Anlegen eines Tickets: Namen, die es in `issues/` und `issues/assets` schon gibt, und was daraus folgt. */
const numbering: Array<{ name: string; issues: string[]; assets: string[]; path: string }> = [
  { name: 'leerer Ordner beginnt bei 1', issues: [], assets: [], path: entryPath('root/f/issues/01-neu.md') },
  {
    name: 'die nächste nach der höchsten',
    issues: ['01-a.md', '02-b.md'],
    assets: [],
    path: entryPath('root/f/issues/03-neu.md')
  },
  { name: 'Lücken bleiben', issues: ['01-a.md', '07-b.md'], assets: [], path: entryPath('root/f/issues/08-neu.md') },
  {
    name: 'Bilder halten ihre Nummer besetzt',
    issues: ['01-a.md'],
    assets: ['04-x-1.png'],
    path: entryPath('root/f/issues/05-neu.md')
  },
  {
    name: 'Kollision mit gleichem Namen: nächste Nummer',
    issues: ['01-neu.md', '02-neu.md'],
    assets: [],
    path: entryPath('root/f/issues/03-neu.md')
  },
  {
    name: 'andere Dateien zählen nicht',
    issues: ['notes.txt', '02-b.md'],
    assets: [],
    path: entryPath('root/f/issues/03-neu.md')
  }
]

const ticket: NewTicket = { feature: 'f', title: 'Neu', type: 'task', description: 'Text' }

describe('newTicketFiles (Nummernvergabe und Namen)', () => {
  it.each(numbering)('$name', ({ issues, assets, path }) => {
    expect(newTicketFiles(ticket, 'neu', entryPath('root/f/issues'), undefined, { issues, assets }, 'de')?.path).toBe(
      path
    )
  })

  it('Bilder tragen die Nummer des Tickets und liegen in assets', () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1])
    const bug = {
      ...ticket,
      bug: { actual: 'a', expected: 'e', steps: 's' },
      images: [{ type: 'image/png' as const, data: png }]
    }
    const files = newTicketFiles(
      bug,
      'neu',
      entryPath('root/f/issues'),
      entryPath('root/f/issues/assets'),
      { issues: ['01-a.md'], assets: [] },
      'de'
    )
    expect(files?.path).toBe('root/f/issues/02-neu.md')
    expect(files?.images.map(({ file }) => file)).toEqual(['root/f/issues/assets/02-neu-1.png'])
    expect(files?.text).toContain('assets/02-neu-1.png')
  })
})

describe('usedNumbers', () => {
  it('liest die Nummer aus Tickets und Bildern, sonst 0', () => {
    expect(usedNumbers(['01-a.md', 'x.md'], ['12-b-1.png'])).toEqual(['01', '0', '12'])
  })
})

describe('imagesValid', () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1])
  const bug = { actual: 'a', expected: 'e', steps: 's' }
  it('ohne Bilder immer', () => expect(imagesValid({})).toBe(true))
  it('Bilder nur an einem Bug', () => expect(imagesValid({ images: [{ type: 'image/png', data: png }] })).toBe(false))
  it('Typ und Inhalt müssen übereinstimmen', () => {
    expect(imagesValid({ bug, images: [{ type: 'image/png', data: png }] })).toBe(true)
    expect(imagesValid({ bug, images: [{ type: 'image/jpeg', data: png }] })).toBe(false)
    expect(imagesValid({ bug, images: [{ type: 'image/png', data: new Uint8Array() }] })).toBe(false)
  })
})

describe('ticketTarget', () => {
  it.each([
    ['.scratch/f/issues/01-a.md', '.scratch/f/issues/01-a.md'],
    ['.scratch/f/issues/sub/01-a.md', undefined],
    ['other/f/issues/01-a.md', undefined],
    ['.scratch/f/spec.md', undefined],
    ['../x/.scratch/f/issues/01-a.md', undefined]
  ])('%s', (path, expected) => expect(ticketTarget('.scratch', path)).toBe(expected))
})

describe('Namen und Ordner', () => {
  it('isFolderName', () => {
    expect(isFolderName('feature')).toBe(true)
    expect(isFolderName('a/b')).toBe(false)
    expect(isFolderName('./a')).toBe(false)
  })
  it('featureFolderTaken ohne Rücksicht auf Groß- und Kleinschreibung der vorhandenen', () => {
    expect(featureFolderTaken(['Alpha', 'beta'], 'alpha')).toBe(true)
    expect(featureFolderTaken(['beta'], 'alpha')).toBe(false)
  })
  it('visibleEntries lässt Verstecktes weg und zählt Verweise zu beiden', () => {
    expect(
      visibleEntries([
        { name: '.git', kind: 'folder' },
        { name: 'b', kind: 'folder' },
        { name: 'a.md', kind: 'file' },
        { name: 'l', kind: 'link' }
      ])
    ).toEqual({ folders: ['b', 'l'], files: ['a.md', 'l'] })
  })
  it('featureShape: ohne spec, map und issues ist es kein Feature', () => {
    expect(featureShape({ folders: [], files: ['x.md'] }, undefined)).toBeUndefined()
    // `releases/` mit nur `plan/` darin (releases/03, Festlegung 4).
    expect(featureShape({ folders: ['plan'], files: [] }, undefined)).toBeUndefined()
    expect(featureShape({ folders: [], files: ['spec.md'] }, undefined)).toEqual({
      hasSpec: true,
      hasMap: false,
      issueEntries: undefined
    })
    expect(featureShape({ folders: ['issues'], files: [] }, { files: [] })).toEqual({
      hasSpec: false,
      hasMap: false,
      issueEntries: { files: [] }
    })
  })
})

describe('Erstes Konzept', () => {
  it('nur mit startSession und ohne Ticket', () => {
    expect(firstTicketInput('f', [], false, 'de')).toBeUndefined()
    expect(firstTicketInput('f', undefined, true, 'de')).toBeUndefined()
    expect(firstTicketInput('f', ['01-a.md'], true, 'de')).toBeUndefined()
    expect(firstTicketInput('f', ['assets'], true, 'en')).toMatchObject({
      feature: 'f',
      type: 'grilling',
      title: 'Initial concept'
    })
  })
})

describe('Vermerk und Spezifikation', () => {
  it('sunsetNote fasst Leerraum im Grund zusammen', () => {
    expect(sunsetNote('de', '2026-01-02', 'ready-for-agent', ' zu  teuer\n')).toBe(
      '2026-01-02: Auf wontfix gesetzt, weil das Feature eingestellt wurde (zu teuer). Status vorher: ready-for-agent.'
    )
  })
  it('assignedEpicSpec: ohne Datei nur mit Epic', () => {
    const feature = { title: 'T', description: 'D' }
    expect(assignedEpicSpec(undefined, feature, '', 'de')).toBeUndefined()
    expect(assignedEpicSpec(undefined, feature, 'e1', 'de')).toMatch(/epic: "?e1"?/)
    expect(assignedEpicSpec('---\ntitle: T\nepic: e1\n---\n', feature, '', 'de')).not.toContain('epic')
  })
  it('editedFeatureSpec: ohne Datei entsteht eine, sonst bleibt das Epic ohne Angabe', () => {
    expect(
      editedFeatureSpec(undefined, { title: 'T' }, { title: 'Neu', description: ' D ', epic: 'e1' }, 'de')
    ).toMatch(/epic: "?e1"?/)
    const current = '---\ntitle: T\nepic: e1\n---\n'
    expect(editedFeatureSpec(current, { title: 'T' }, { title: 'Neu', description: 'D' }, 'de')).toMatch(/epic: "?e1"?/)
    expect(
      editedFeatureSpec(current, { title: 'T' }, { title: 'Neu', description: 'D', epic: '' }, 'de')
    ).not.toContain('epic')
  })

  it('editedFeatureSpec: setzt oder entfernt autopilot: true mit „Speichern“, ohne Angabe bleibt es (always-on-agents/20)', () => {
    const current = '---\ntitle: T\nepic: e1\n---\n'
    expect(editedFeatureSpec(current, { title: 'T' }, { title: 'T', description: '', autopilot: true }, 'de')).toBe(
      '---\ntitle: T\nepic: e1\nautopilot: true\n---\n'
    )
    const marked = '---\ntitle: T\nautopilot: true\nepic: e1\n---\n'
    expect(editedFeatureSpec(marked, { title: 'T' }, { title: 'T', description: '' }, 'de')).toBe(marked)
    expect(editedFeatureSpec(marked, { title: 'T' }, { title: 'T', description: '', autopilot: false }, 'de')).toBe(
      current
    )
    expect(
      editedFeatureSpec(undefined, { title: 'T' }, { title: 'Neu', description: '', autopilot: true }, 'de')
    ).toMatch(/^---\ntitle: "Neu"\nautopilot: true\n---\n/)
  })

  it('editedFeatureSpec: ändert beide Markierungen in einem Schreiben (workflows/87)', () => {
    const current = '---\ntitle: T\nautopilot: true\n---\n'
    const input = { title: 'T', description: '', autopilot: false, fastlane: true }
    expect(editedFeatureSpec(current, { title: 'T' }, input, 'de')).toBe('---\ntitle: T\nfastlane: true\n---\n')
  })
})

describe('linkedSessionSpec (sessions/54)', () => {
  const alpha = { title: 'Alpha', description: 'Kurz.' }

  it('ergänzt die Session in sessions: und lässt den Rest der Datei', () => {
    const spec = '---\ntitle: "Alpha"\nepic: "welt"\n---\n\n# Alpha\n\nText.\n'
    expect(linkedSessionSpec(spec, alpha, sid('s-1'), 'de')).toBe(
      '---\ntitle: "Alpha"\nepic: "welt"\nsessions: ["s-1"]\n---\n\n# Alpha\n\nText.\n'
    )
    const twice = linkedSessionSpec(linkedSessionSpec(spec, alpha, sid('s-1'), 'de')!, alpha, sid('s-2'), 'de')
    expect(twice).toContain('sessions: ["s-1","s-2"]')
  })

  it('ändert nichts, wenn die Session schon dort steht', () => {
    expect(linkedSessionSpec('---\nsessions: ["s-1"]\n---\n# Alpha\n', alpha, sid('s-1'), 'de')).toBeUndefined()
  })

  it('legt ohne Datei eine spec.md mit Titel, Beschreibung und der Session an', () => {
    const created = linkedSessionSpec(undefined, alpha, sid('s-1'), 'de')!
    expect(created).toContain('title: "Alpha"')
    expect(created).toContain('description: "Kurz."')
    expect(created).toContain('sessions: ["s-1"]')
    expect(created).toContain('# Alpha')
  })
})

describe('unlinkedSessionSpec (sessions/55)', () => {
  it('nimmt die IDs aus sessions: und lässt den Rest; die letzte nimmt die Zeile mit', () => {
    const spec = '---\ntitle: "Alpha"\nsessions: ["s-1","alt"]\n---\n\n# Alpha\n'
    expect(unlinkedSessionSpec(spec, sids('s-1'))).toBe('---\ntitle: "Alpha"\nsessions: ["alt"]\n---\n\n# Alpha\n')
    expect(unlinkedSessionSpec(spec, sids('neu', 's-1', 'alt'))).toBe('---\ntitle: "Alpha"\n---\n\n# Alpha\n')
  })

  it('ändert nichts ohne Datei oder ohne die IDs', () => {
    expect(unlinkedSessionSpec(undefined, sids('s-1'))).toBeUndefined()
    expect(unlinkedSessionSpec('---\nsessions: ["s-2"]\n---\n# Alpha\n', sids('s-1'))).toBeUndefined()
  })
})

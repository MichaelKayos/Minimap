/** Der Backlog der Planungsfläche als Zeilen (releases/07): Baum, Wörter, Plakette, Filter und Suche. */
import { describe, expect, it } from 'vitest'
import type { ScopeEntry } from '@src/shared/releases/model'
import { openVersions } from '@src/shared/releases/scope'
import { backlogRows, type BacklogOptions, type BacklogRow } from '@src/renderer/src/workflow/release-backlog'
import type { ReleaseSource } from '@src/renderer/src/workflow/releases-view'
import { feature } from '../../../builders'
import { numbered, release } from '../../../release-builders'

const source: ReleaseSource = {
  features: [
    feature({ id: 'updates', title: 'Aktualisieren', epic: 'launch' }),
    feature({ id: 'farm', title: 'Farm', epic: 'launch' }),
    feature({ id: 'solo', title: 'Solo' }),
    feature({ id: 'alt', title: 'Alt', epic: 'launch', sunset: true })
  ],
  tickets: [
    numbered('updates/01', { title: 'Suchen', status: 'resolved' }),
    numbered('updates/02', { title: 'Laden', blockedBy: ['01', 'solo/01'] }),
    numbered('farm/01', { title: 'Felder' }),
    numbered('solo/01', { title: 'Allein' }),
    numbered('alt/01', { title: 'Früher' })
  ],
  epics: [{ id: 'launch', title: 'Start', description: '', features: ['farm', 'updates'] }],
  doneInMain: [],
  sessionState: () => 'none'
}

const all = ['epic:launch', 'feature:updates', 'feature:farm', 'feature:solo']
function rowsOf(options: Partial<BacklogOptions> = {}, scopes: Record<string, ScopeEntry[]> = {}) {
  const releases = Object.entries(scopes).map(([version, scope]) => release({ version, scope }))
  const tree = backlogRows(source, {
    query: '',
    unplannedOnly: false,
    showSunset: false,
    expanded: new Set(all),
    looseOrder: [],
    versionsOf: openVersions(releases, source),
    ...options
  })
  return { ...tree, ids: [...tree.epics, ...tree.loose].map(({ entry }) => entry.id) }
}
const row = (rows: readonly BacklogRow[], id: string): BacklogRow | undefined =>
  rows.find(({ entry }) => entry.id === id)

describe('backlogRows', () => {
  it('stellt Epics, Features und Tickets als Baum in der Folge der Priorität dar, ohne eingestellte Features', () => {
    const { epics, loose } = rowsOf()
    expect(epics.map(({ entry, depth }) => [entry.id, depth])).toEqual([
      ['launch', 0],
      ['farm', 1],
      ['farm/01', 2],
      ['updates', 1],
      ['updates/01', 2],
      ['updates/02', 2]
    ])
    expect(loose.map(({ entry }) => entry.id)).toEqual(['solo', 'solo/01'])
    expect(rowsOf({ showSunset: true }).ids).toContain('alt')
  })

  it('zeigt zugeklappt nur die oberste Ebene', () => {
    const { ids, epics } = rowsOf({ expanded: new Set() })
    expect(ids).toEqual(['launch', 'solo'])
    expect(epics[0]).toMatchObject({ foldable: true, open: false })
  })

  it('nennt Fortschritt bei Epic und Feature, mit eingestellten als verworfen, und den Zustand eines Tickets', () => {
    const { epics } = rowsOf()
    expect(row(epics, 'launch')?.stand).toEqual({ progress: { done: 1, total: 3, discarded: 1 } })
    expect(row(epics, 'updates')?.stand).toEqual({ progress: { done: 1, total: 2, discarded: 0 } })
    expect(row(epics, 'updates/02')?.stand).toMatchObject({ number: '02', state: { word: 'blockiert' } })
  })

  it('nennt je Zeile ihre offenen Releases', () => {
    const { epics } = rowsOf(
      {},
      { '0.2.0': [{ kind: 'feature', id: 'updates' }], '0.1.0': [{ kind: 'ticket', id: 'updates/01' }] }
    )
    expect(row(epics, 'updates/01')?.versions).toEqual(['0.1.0', '0.2.0'])
    expect(row(epics, 'updates')?.versions).toEqual(['0.2.0'])
    expect(row(epics, 'launch')?.versions).toEqual([])
  })

  it('„nicht eingeplant“ lässt nur stehen, was in keinem offenen Release steht', () => {
    const filtered = (...scope: ScopeEntry[]) => rowsOf({ unplannedOnly: true }, { '0.1.0': scope }).ids
    expect(filtered({ kind: 'feature', id: 'updates' })).toEqual(['launch', 'farm', 'farm/01', 'solo', 'solo/01'])
    expect(filtered({ kind: 'epic', id: 'launch' })).toEqual(['solo', 'solo/01'])
    // Das Feature selbst steht in keinem Release, auch wenn es sein einziges Ticket tut (Festlegung 15).
    expect(filtered({ kind: 'epic', id: 'launch' }, { kind: 'ticket', id: 'solo/01' })).toEqual(['solo'])
  })

  it('findet über Titel und Kennung und klappt die Eltern eines Treffers auf', () => {
    const found = (query: string) => rowsOf({ query, expanded: new Set() }).ids
    expect(found(' laden ')).toEqual(['launch', 'updates', 'updates/02'])
    expect(found('updates #01')).toEqual(['launch', 'updates', 'updates/01'])
    expect(found('Farm')).toEqual(['launch', 'farm'])
    expect(found('Start')).toEqual(['launch'])
    expect(found('nirgends')).toEqual([])
  })
})

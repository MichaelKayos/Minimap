import { describe, expect, it } from 'vitest'
import { de } from '@src/shared/i18n/de'
import {
  choiceOf,
  earlierRows,
  sourceGroups,
  statusLine,
  versionOptions
} from '@src/renderer/src/work-contexts/sources'
import type { SessionSource, SourcesView } from '@src/shared/work-contexts/sources'

const words = de.workContextSources
const id = (n: number) => `b0000000-0000-4000-8000-00000000000${n}`
const project = 'a0000000-0000-4000-8000-000000000001'
const linked: SessionSource = {
  session: 's1',
  contextId: id(1),
  projectId: project,
  project: '/a',
  foreign: false,
  title: 'B',
  state: 'paused',
  current: 2,
  mode: 'fixed',
  fixed: 1,
  grant: 'revoked',
  created: 1,
  updated: 1
}

describe('Ansicht der Wissensquellen (Ticket 63)', () => {
  it('behält eine verknüpfte Quelle, die nicht mehr zur Wahl steht, in ihrem Projekt', () => {
    const view: SourcesView = { sources: [linked], uses: [], candidates: [] }
    const [group] = sourceGroups(view)
    expect(group).toMatchObject({ project: '/a', foreign: false, rows: [{ id: id(1), status: { kind: 'revoked' } }] })
  })

  it('nennt den Zustand als Wort, Widerruf vor früherer Verwendung', () => {
    expect(statusLine({ kind: 'revoked', used: 3, newer: true }, words)).toBe(
      'Freigabe widerrufen · Zuletzt verwendet · V3 · Neue Version verfügbar'
    )
    expect(statusLine({ kind: 'prepared', prepared: 4, used: 3, newer: true }, words)).toBe(
      'Bestätigt · V4 · Noch nicht übermittelt · Zuletzt verwendet · V3 · Neue Version verfügbar'
    )
    expect(statusLine({ kind: 'linked', newer: false }, words)).toBe('Verknüpft · Noch nicht freigegeben')
    expect(statusLine({ kind: 'unclear', unclear: 2, newer: false }, words)).toBe('Übermittlung ungewiss · V2')
    expect(statusLine({ kind: 'unclear', unclear: 3, used: 2, newer: false }, words)).toBe(
      'Übermittlung ungewiss · V3 · Zuletzt verwendet · V2'
    )
  })

  it('bietet dynamisch, heutige, gewählte und benannte Fassungen an und liest nur gültige Werte', () => {
    const row = {
      id: id(1),
      title: 'B',
      state: 'paused' as const,
      revision: 3,
      milestones: [{ revision: 2, name: 'Plan' }],
      source: linked
    }
    expect(versionOptions(row, words).map((option) => option.label)).toEqual([
      'Dynamisch',
      'Fest · V3',
      'Fest · V2 Plan',
      'Fest · V1'
    ])
    expect(choiceOf('fixed:2')).toEqual({ mode: 'fixed', revision: 2 })
    expect(choiceOf('dynamic')).toEqual({ mode: 'dynamic' })
    expect(choiceOf('fixed:x')).toBeUndefined()
    expect(choiceOf('anders')).toBeUndefined()
  })

  it('zeigt entfernte Quellen nur mit belegter Verwendung, auch gelöschte', () => {
    const use = {
      session: 's1',
      contextId: id(2),
      revision: 5,
      sections: ['tests'],
      commandId: 'c',
      outcome: 'sent' as const,
      at: 1
    }
    expect(earlierRows({ sources: [], uses: [use], candidates: [] }, 's1', words)).toEqual([
      { id: id(2), label: 'Quelle gelöscht · Frühere Wissensquelle · V5 verwendet' }
    ])
    expect(earlierRows({ sources: [], uses: [{ ...use, outcome: 'unclear' }], candidates: [] }, 's1', words)).toEqual([
      { id: id(2), label: 'Quelle gelöscht · Frühere Wissensquelle · V5 Übermittlung ungewiss' }
    ])
  })
})

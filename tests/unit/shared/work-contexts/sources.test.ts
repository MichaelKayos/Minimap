import { describe, expect, it } from 'vitest'
import {
  choiceAtLink,
  earlierSources,
  loadRevision,
  selected,
  sourceAttachment,
  sourceDigest,
  sourceSections,
  sourceStatus,
  sourceText,
  type SessionSource,
  type SourceUse
} from '@src/shared/work-contexts/sources'
import { de } from '@src/shared/i18n/de'

const contextId = '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a01'
const source: SessionSource = {
  session: 's1',
  contextId,
  projectId: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a02',
  project: '/b',
  foreign: false,
  title: 'B',
  state: 'active',
  current: 3,
  mode: 'dynamic',
  grant: 'none',
  created: 1,
  updated: 1
}
const use = (revision: number, outcome: SourceUse['outcome'], at: number, session = 's1'): SourceUse => ({
  session,
  contextId,
  revision,
  sections: ['requirements'],
  commandId: `c${at}`,
  outcome,
  at
})
const prepared = { revision: 4, sections: ['requirements'], digest: '0123456789abcdef', grant: contextId }

describe('Versionswahl einer Wissensquelle (D14, D33)', () => {
  it('belegt aktive Quellen dynamisch und übrige fest auf der heutigen Fassung vor', () => {
    expect(choiceAtLink('active', 3)).toEqual({ mode: 'dynamic' })
    for (const state of ['paused', 'completed', 'archived'] as const)
      expect(choiceAtLink(state, 3)).toEqual({ mode: 'fixed', revision: 3 })
  })

  it('lädt dynamisch die heutige, fest die gewählte Fassung', () => {
    expect(loadRevision(source)).toBe(3)
    expect(loadRevision({ ...source, mode: 'fixed', fixed: 1 })).toBe(1)
  })
})

describe('Verknüpft, freigegeben, verwendet und widerrufen (D54)', () => {
  it('unterscheidet Verknüpfung ohne Freigabe von Freigabe ohne Verwendung', () => {
    expect(sourceStatus(source, [])).toEqual({ kind: 'linked', newer: false })
    expect(sourceStatus({ ...source, grant: 'live' }, [])).toEqual({ kind: 'released', newer: false })
  })

  it('belegt erst eine angenommene Übermittlung, offene und Bestätigung zählen nicht', () => {
    const live = { ...source, grant: 'live' as const }
    expect(sourceStatus(live, [use(3, 'pending', 5)])).toEqual({ kind: 'released', newer: false })
    expect(sourceStatus({ ...live, prepared }, [])).toEqual({ kind: 'prepared', prepared: 4, newer: false })
    expect(sourceStatus(live, [use(3, 'sent', 5)])).toEqual({ kind: 'used', used: 3, newer: false })
    expect(sourceStatus(live, [use(3, 'unclear', 5)])).toEqual({ kind: 'unclear', unclear: 3, newer: false })
  })

  it('zählt eine ungewisse Übermittlung nie als Verwendung, auch nicht nach Widerruf', () => {
    const live = { ...source, grant: 'live' as const, current: 3 }
    expect(sourceStatus(live, [use(2, 'sent', 5), use(3, 'unclear', 6)])).toEqual({
      kind: 'unclear',
      unclear: 3,
      used: 2,
      newer: false
    })
    expect(sourceStatus({ ...live, grant: 'revoked' }, [use(3, 'unclear', 6)])).toEqual({
      kind: 'revoked',
      newer: false
    })
  })

  it('behält die verwendete V3 und weist V4 nur als verfügbar aus, bis sie übermittelt ist', () => {
    const live = { ...source, grant: 'live' as const, current: 4 }
    expect(sourceStatus(live, [use(3, 'sent', 5)])).toEqual({ kind: 'used', used: 3, newer: true })
    expect(sourceStatus({ ...live, prepared }, [use(3, 'sent', 5)])).toEqual({
      kind: 'prepared',
      prepared: 4,
      used: 3,
      newer: true
    })
    expect(sourceStatus(live, [use(3, 'sent', 5), use(4, 'sent', 6)])).toEqual({ kind: 'used', used: 4, newer: false })
  })

  it('zeigt eine feste Quelle mit neuerer Fassung als verfügbar, ohne die Wahl zu ändern', () => {
    const fixed = { ...source, grant: 'live' as const, mode: 'fixed' as const, fixed: 3, current: 4 }
    expect(sourceStatus(fixed, [use(3, 'sent', 5)])).toEqual({ kind: 'used', used: 3, newer: true })
    expect(loadRevision(fixed)).toBe(3)
  })

  it('stellt den Widerruf vor frühere Freigabe, Bestätigung und Verwendung', () => {
    const revoked = { ...source, grant: 'revoked' as const, prepared }
    expect(sourceStatus(revoked, [use(3, 'sent', 5)])).toEqual({ kind: 'revoked', used: 3, newer: false })
  })

  it('weist entfernte Quellen nur mit belegter Verwendung als frühere aus', () => {
    const other = '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a09'
    const uses = [
      use(2, 'sent', 1),
      { ...use(5, 'sent', 2), contextId: other },
      { ...use(6, 'pending', 3), contextId: other }
    ]
    expect(earlierSources('s1', [source], uses)).toEqual([{ contextId: other, revision: 5, outcome: 'sent' }])
    expect(earlierSources('s2', [], uses)).toEqual([])
  })
})

describe('Abschnitte einzeln nachladen (D07, D25)', () => {
  const layouts = [
    { section: 'requirements', kind: 'requirements' as const, hidden: false, base: false },
    { section: 'decisions', kind: 'decisions' as const, hidden: true, base: true },
    { section: 'notes-private', kind: 'custom' as const, name: 'Notizen', hidden: false, base: false },
    { section: 'tests', kind: 'tests' as const, hidden: false, base: false }
  ]
  const rights = [
    { section: 'requirements', role: 'read' as const, confirm: true, export: false },
    { section: 'decisions', role: 'suggest' as const, confirm: true, export: false },
    { section: 'notes-private', role: 'private' as const, confirm: true, export: false },
    { section: 'tests', role: 'edit' as const, confirm: false, export: false },
    { section: 'legacy', role: 'read' as const, confirm: true, export: false }
  ]
  const entries = [
    { id: contextId, section: 'requirements', text: 'Anforderung' },
    { id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a03', section: 'decisions', text: 'Entscheidung' },
    { id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a04', section: 'notes-private', text: 'Geheim' },
    { id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a05', section: 'tests', text: '  ' },
    { id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a06', section: 'legacy', text: 'Alt' }
  ]

  it('bietet nur heute lesbare Abschnitte mit Inhalt an, ausgeblendete und alte eingeschlossen', () => {
    const sections = sourceSections(entries, layouts, rights)
    expect(sections.map((section) => section.section)).toEqual(['requirements', 'decisions', 'legacy'])
    expect(JSON.stringify(sections)).not.toContain('Geheim')
  })

  it('nimmt nur ausdrücklich gewählte Abschnitte und bindet die Prüfsumme an Fassung und Inhalt', () => {
    const sections = sourceSections(entries, layouts, rights)
    const one = selected(sections, ['decisions'])
    expect(one.map((section) => section.section)).toEqual(['decisions'])
    expect(selected(sections, [])).toEqual([])
    expect(sourceDigest(3, one)).toMatch(/^[0-9a-f]{16}$/)
    expect(sourceDigest(3, one)).not.toBe(sourceDigest(4, one))
    expect(sourceDigest(3, one)).not.toBe(sourceDigest(3, selected(sections, ['requirements'])))
  })

  it('übergibt Dateiverweise als Text und nennt Rolle und Projekt', () => {
    const sections = [{ section: 'files', kind: 'files', entries: ['src/a.ts'] }]
    const words = { kinds: de.workContextStructure.kinds, readOnly: de.workContextSources.readOnlyFrom }
    expect(sourceText('B', '/b', 3, sections, words)).toBe(
      '# B · V3\n\nWissensquelle · Nur lesen · /b\n\n## Relevante Dateien und Links\n- src/a.ts\n'.replace(
        'Relevante Dateien und Links',
        de.workContextStructure.kinds.files
      )
    )
    expect(sourceAttachment(contextId)).toBe('minimap-source-5d0f2a52.md')
  })
})

import { describe, expect, it } from 'vitest'
import type { Grant } from '@src/shared/work-contexts/access'
import type { SectionLayout } from '@src/shared/work-contexts/structure'
import {
  allSections,
  arrangeSections,
  canLast,
  grantGroups,
  rightControls,
  sectionName,
  withRole
} from '@src/renderer/src/work-contexts/sections'

const kinds = { goal: 'Ziel und Beschreibung', 'open-tasks': 'Offene Aufgaben', notes: 'Notizen' }
const layout: SectionLayout[] = [
  { section: 'goal', kind: 'goal', hidden: false, base: true },
  { section: 'open-tasks', kind: 'open-tasks', name: 'To-dos', hidden: false, base: true },
  { section: 'tests', kind: 'tests', hidden: true, base: false }
]
const entry = (id: string, section: string) => ({ id, section, text: id, changed: false })

describe('Abschnitte im Editor (Ticket 54)', () => {
  it('nennt den eigenen Namen, sonst den der Art', () => {
    expect(sectionName(layout[0]!, kinds)).toBe('Ziel und Beschreibung')
    expect(sectionName(layout[1]!, kinds)).toBe('To-dos')
  })

  it('ordnet nach der Struktur, zeigt leere, lässt ausgeblendete weg und hängt Abschnitte ohne Zeile an', () => {
    const sections = [
      { key: 'notes', entries: [entry('n', 'notes')] },
      { key: 'tests', entries: [entry('t', 'tests')] },
      { key: 'goal', entries: [entry('g', 'goal')] }
    ]
    const arranged = arrangeSections(sections, layout, (item) => sectionName(item, kinds))
    expect(arranged.map(({ key, name }) => [key, name])).toEqual([
      ['goal', 'Ziel und Beschreibung'],
      ['open-tasks', 'To-dos'],
      ['notes', undefined]
    ])
    expect(arranged[1]?.entries).toEqual([])
  })

  it('führt für Struktur und Rechte auch ausgeblendete und alte Abschnitte', () => {
    expect(allSections(layout, ['notes', 'goal', 'notes']).map((item) => item.section)).toEqual([
      'goal',
      'open-tasks',
      'tests',
      'notes'
    ])
  })
})

describe('Rechte je Abschnitt (Ticket 54)', () => {
  const right = { section: 'goal', role: 'edit' as const, confirm: true, export: true }

  it('„Bearbeiten“ wählen entfernt kein Häkchen', () => {
    expect(withRole({ ...right, role: 'suggest' }, 'edit')).toEqual(right)
    expect(withRole(right, 'private')).toEqual({ ...right, role: 'private' })
    expect(withRole(withRole(right, 'private'), 'edit')).toEqual(right)
    // Bearbeiten ohne Bestätigung → Vorschlagen → Bearbeiten: die Bestätigung bleibt gespeichert und sichtbar.
    const automatic = { ...right, confirm: false }
    const back = withRole(withRole(automatic, 'suggest'), 'edit')
    expect(back).toEqual({ ...automatic, confirm: true })
    expect(rightControls(back, { base: false }).confirm).toEqual({ checked: true, disabled: false })
  })

  it('zeigt Häkchen nach Wirkung: Privat sperrt Grundkontext und Export, nur Bearbeiten lässt die Bestätigung frei', () => {
    expect(rightControls(right, { base: true })).toEqual({
      role: 'edit',
      confirm: { checked: true, disabled: false },
      base: { checked: true, disabled: false },
      export: { checked: true, disabled: false }
    })
    expect(rightControls({ ...right, role: 'private' }, { base: true })).toMatchObject({
      base: { checked: false, disabled: true },
      export: { checked: false, disabled: true }
    })
    expect(rightControls({ ...right, role: 'suggest', confirm: false }, { base: false }).confirm).toEqual({
      checked: true,
      disabled: true
    })
    expect(rightControls({ ...right, role: 'read' }, { base: false }).confirm).toEqual({
      checked: false,
      disabled: true
    })
  })
})

describe('Freigaben je Konto (Ticket 54)', () => {
  const grant = (id: string, scope: Grant['scope'], account: string, created: number, revoked?: number): Grant => ({
    id,
    scope,
    use: 'target',
    agent: 'codex',
    account,
    created,
    ...(scope === 'session' && { session: 's1', instance: 'codex' }),
    ...(revoked !== undefined && { revoked })
  })

  it('trennt Sessionfreigaben und Dauerrechte und gruppiert je Agent und Konto, neueste zuerst', () => {
    const grants = [
      grant('a', 'session', 'konto-a', 1),
      grant('b', 'durable', 'konto-a', 2),
      grant('c', 'session', 'konto-b', 3),
      grant('d', 'session', 'konto-a', 4, 5)
    ]
    expect(grantGroups(grants, 'session').map((group) => [group.account, group.grants.map(({ id }) => id)])).toEqual([
      ['konto-a', ['d', 'a']],
      ['konto-b', ['c']]
    ])
    expect(grantGroups(grants, 'durable').map((group) => group.grants.map(({ id }) => id))).toEqual([['b']])
  })

  it('bietet ein Dauerrecht nur aus einer aktiven Sessionfreigabe an, solange es für Agent und Konto keines gibt', () => {
    const grants = [grant('a', 'session', 'konto-a', 1), grant('b', 'session', 'konto-b', 2)]
    expect(canLast(grants, grants[0]!)).toBe(true)
    expect(canLast([...grants, grant('c', 'durable', 'konto-a', 3)], grants[0]!)).toBe(false)
    // Ein widerrufenes Dauerrecht verhindert kein neues.
    expect(canLast([...grants, grant('c', 'durable', 'konto-a', 3, 4)], grants[0]!)).toBe(true)
    expect(canLast(grants, grant('d', 'session', 'konto-a', 5, 6))).toBe(false)
    expect(canLast(grants, grant('e', 'durable', 'konto-a', 5))).toBe(false)
  })
})

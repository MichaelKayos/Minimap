import { describe, expect, it } from 'vitest'
import * as v from 'valibot'
import { agentCallSchema, inSections, progressChanges } from '@src/shared/work-contexts/agent-tools'

const id = 'a1b2c3d4-0000-4000-8000-000000000001'
const open = [
  { id, section: 'open-tasks', text: 'P1 Prüfen' },
  { id: 'a1b2c3d4-0000-4000-8000-000000000002', section: 'goal', text: 'Ziel' }
]
const idOf = (index: number) => `a1b2c3d4-0000-4000-8000-00000000010${index}`
const doneOf = (task: string) => task.replace(/1$/, '9')
const progress = (fields: object) => ({ op: 'progress' as const, id, base: 1, ...fields })

describe('Werkzeugaufrufe als Änderungen (Ticket 66)', () => {
  it('erledigt eine offene Aufgabe ohne Priorität und legt Aufgaben, Tests, Dateien und Blocker an', () => {
    expect(
      progressChanges(
        progress({ done: [id], open: ['Neu'], tests: ['grün'], files: ['a.ts'], blockers: ['CI'] }),
        open,
        idOf,
        doneOf
      )
    ).toEqual([
      { kind: 'remove', id },
      { kind: 'add', entry: { id: doneOf(id), section: 'done-tasks', text: 'Prüfen' } },
      { kind: 'add', entry: { id: idOf(0), section: 'open-tasks', text: 'Neu' } },
      { kind: 'add', entry: { id: idOf(1), section: 'tests', text: 'grün' } },
      { kind: 'add', entry: { id: idOf(2), section: 'files', text: 'a.ts' } },
      { kind: 'add', entry: { id: idOf(3), section: 'blockers', text: 'CI' } }
    ])
  })

  it('kennt nur offene Aufgaben, die der Agent lesen kann', () => {
    expect(progressChanges(progress({ done: [open[1]!.id] }), open, idOf, doneOf)).toBeUndefined()
    expect(progressChanges(progress({ done: [id] }), [], idOf, doneOf)).toBeUndefined()
  })

  it('meldet eine schon erledigte Fassung nicht noch einmal', () => {
    const reported = [...open, { id: doneOf(id), section: 'done-tasks', text: 'Prüfen' }]
    expect(progressChanges(progress({ done: [id] }), reported, idOf, doneOf)).toEqual([])
  })

  it('liest Aufrufe streng: kein leerer Fortschritt, keine fremden Felder', () => {
    expect(v.is(agentCallSchema, progress({}))).toBe(false)
    expect(v.is(agentCallSchema, progress({ tests: [] }))).toBe(false)
    expect(v.is(agentCallSchema, progress({ tests: ['  '] }))).toBe(false)
    expect(v.is(agentCallSchema, { op: 'list', account: 'x' })).toBe(false)
    expect(v.is(agentCallSchema, { op: 'load', id, sections: [] })).toBe(false)
    expect(v.is(agentCallSchema, { op: 'load', id, sections: ['goal'], revision: 2 })).toBe(true)
  })

  it('filtert nach Abschnitten nur, wenn welche genannt sind', () => {
    expect(inSections(open)).toEqual(open)
    expect(inSections(open, ['goal'])).toEqual([open[1]])
  })
})

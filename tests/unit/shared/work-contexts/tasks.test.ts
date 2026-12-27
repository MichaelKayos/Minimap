import { describe, expect, it } from 'vitest'
import { addTask, formatTask, parseTask, shortProgress, toggleTask } from '@src/shared/work-contexts/tasks'
import { SECTION_KINDS, TEMPLATES, templateSections } from '@src/shared/work-contexts/templates'

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`

describe('Aufgaben (Ticket 54)', () => {
  it('liest und schreibt die optionale Priorität vorn im Text', () => {
    expect(parseTask('P1 Tests ergänzen')).toEqual({ text: 'Tests ergänzen', priority: 1 })
    expect(parseTask('Tests ergänzen')).toEqual({ text: 'Tests ergänzen' })
    expect(parseTask('P9 bleibt Text')).toEqual({ text: 'P9 bleibt Text' })
    expect(formatTask({ text: 'Tests', priority: 0 })).toBe('P0 Tests')
    expect(formatTask({ text: 'Tests' })).toBe('Tests')
  })

  it('legt eine offene Aufgabe an', () => {
    expect(addTask({ text: ' Doku ', priority: 2 }, id(1))).toEqual({
      kind: 'add',
      entry: { id: id(1), section: 'open-tasks', text: 'P2 Doku' }
    })
  })

  it('erledigt eine Aufgabe als Entfernen und neuen Eintrag, ohne Priorität', () => {
    const open = { id: id(1), section: 'open-tasks', text: 'P1 Doku' }
    expect(toggleTask(open, id(2))).toEqual([
      { kind: 'remove', id: id(1) },
      { kind: 'add', entry: { id: id(2), section: 'done-tasks', text: 'Doku' } }
    ])
    expect(toggleTask({ id: id(2), section: 'done-tasks', text: 'Doku' }, id(3))[1]).toEqual({
      kind: 'add',
      entry: { id: id(3), section: 'open-tasks', text: 'Doku' }
    })
  })

  it('leitet den Kurzfortschritt nur aus bestätigten, nicht leeren Einträgen ab', () => {
    const entries = [
      { id: id(1), section: 'open-tasks', text: 'P1 A' },
      { id: id(2), section: 'open-tasks', text: '  ' },
      { id: id(3), section: 'done-tasks', text: 'B' },
      { id: id(4), section: 'blockers', text: 'C' },
      { id: id(5), section: 'tests', text: '32 bestanden' },
      { id: id(6), section: 'notes', text: 'D' }
    ]
    expect(shortProgress(entries)).toEqual({ done: 1, open: 1, blockers: 1, tests: 1 })
    expect(shortProgress([])).toEqual({ done: 0, open: 0, blockers: 0, tests: 0 })
  })
})

describe('Vorlagen (Ticket 54)', () => {
  it('jede der sechs Vorlagen enthält jede der elf Abschnittsarten genau einmal', () => {
    expect(TEMPLATES).toHaveLength(6)
    for (const template of TEMPLATES) {
      const sections = templateSections(template).map((item) => item.section)
      expect(sections.toSorted()).toEqual([...SECTION_KINDS].toSorted())
      expect(sections[0]).toBe('goal')
    }
  })

  it('setzt Rechte nach der Spezifikation: Fortschritt automatisch, Planung nur mit Bestätigung', () => {
    const rights = Object.fromEntries(templateSections('feature').map((item) => [item.section, item.right]))
    for (const automatic of ['done-tasks', 'files', 'tests'])
      expect(rights[automatic]).toMatchObject({ role: 'edit', confirm: false })
    for (const planned of ['goal', 'requirements', 'decisions', 'architecture', 'open-tasks', 'blockers', 'next-steps'])
      expect(rights[planned]).toMatchObject({ role: 'suggest', confirm: true })
  })
})

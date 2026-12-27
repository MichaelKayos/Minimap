import { describe, expect, it } from 'vitest'
import type { WorkContextSummary } from '@src/shared/work-contexts/model'
import { de } from '@src/shared/i18n/de'
import { en } from '@src/shared/i18n/en'
import {
  emptyKind,
  FILTER_STATES,
  plainFacts,
  workContextRows,
  WORK_CONTEXT_STATES,
  type RowFacts
} from '@src/renderer/src/work-contexts/list'

const projectId = '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11'
const summary = (id: string, title: string, updated: number): WorkContextSummary => ({
  id,
  projectId,
  title,
  revision: 1,
  created: 1,
  updated
})
const alpha = summary('7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11', 'Git-Leiste', 100)
const beta = summary('8e555951-9dc0-41e8-a0e4-6c3b2b4b6f22', 'Kontextfenster', 300)
const gamma = summary('9f666a62-9dc0-41e8-a0e4-6c3b2b4b6f33', 'Ribbon', 200)

const texts = (messages: typeof de) => ({
  ...messages.workContexts,
  when: (stamp: number) => `@${stamp}`
})
const all = { query: '', state: 'all' as const }

describe('Liste der Arbeitsstände (M15, Ticket 53)', () => {
  it('zeigt Namen, Zustand als Wort, Verknüpfungen und letzte Änderung, zuletzt geänderte zuerst', () => {
    const rows = workContextRows([alpha, beta, gamma], all, plainFacts(gamma.id), texts(de))
    expect(rows.map(({ title }) => title)).toEqual(['Kontextfenster', 'Ribbon', 'Git-Leiste'])
    expect(rows[1]).toEqual({
      id: gamma.id,
      title: 'Ribbon',
      state: 'active',
      stateWord: 'Aktiv',
      links: 'Ohne Verknüpfung',
      changed: 'Geändert @200',
      detail: 'Ohne Verknüpfung · Geändert @200',
      current: true
    })
    expect(rows.filter(({ current }) => current)).toHaveLength(1)
  })

  it('zeigt einen beschädigten Stand als Wort zwischen den übrigen (S-03)', () => {
    const damaged = { ...summary(beta.id, '', 50), damaged: true as const }
    const rows = workContextRows([alpha, damaged], all, plainFacts(), texts(de))
    expect(rows.map(({ stateWord }) => stateWord)).toEqual(['Aktiv', 'Beschädigt'])
    expect(workContextRows([damaged], all, plainFacts(), texts(en))[0]?.stateWord).toBe('Damaged')
  })

  it('nennt Verknüpfungen als Zahl mit Wort, auf Deutsch und Englisch', () => {
    const facts: RowFacts = { ...plainFacts(), links: (item) => (item.id === alpha.id ? 1 : 3) }
    expect(workContextRows([alpha, beta], all, facts, texts(de)).map(({ links }) => links)).toEqual([
      '3 Verknüpfungen',
      '1 Verknüpfung'
    ])
    const english = workContextRows([alpha], all, plainFacts(), texts(en))[0]
    expect(english).toMatchObject({ stateWord: 'Active', links: 'No links', changed: 'Changed @100' })
  })

  it('die Suche trifft Teile des Namens ohne Rücksicht auf Groß- und Kleinschreibung', () => {
    const rows = workContextRows([alpha, beta, gamma], { query: '  RIB ', state: 'all' }, plainFacts(), texts(de))
    expect(rows.map(({ title }) => title)).toEqual(['Ribbon'])
    expect(workContextRows([alpha], { query: 'xyz', state: 'all' }, plainFacts(), texts(de))).toEqual([])
  })

  it('der Zustandsfilter wirkt zusätzlich zur Suche; ein künftiger Zustand bleibt ausgefiltert', () => {
    expect(WORK_CONTEXT_STATES).toContain('active')
    // Ein Stand, den es nach dem Lebenszyklus (57) in einem anderen Zustand gäbe.
    const facts: RowFacts = {
      ...plainFacts(),
      state: (item) => (item.id === beta.id ? ('paused' as never) : 'active')
    }
    const words = { ...texts(de), states: { active: 'Aktiv', paused: 'Pausiert' } as never }
    const active = workContextRows([alpha, beta, gamma], { query: '', state: 'active' }, facts, words)
    expect(active.map(({ title }) => title)).toEqual(['Ribbon', 'Git-Leiste'])
    const searched = workContextRows([alpha, beta, gamma], { query: 'git', state: 'active' }, facts, words)
    expect(searched.map(({ title }) => title)).toEqual(['Git-Leiste'])
    expect(workContextRows([alpha, beta, gamma], all, facts, words)).toHaveLength(3)
  })

  it('leer: ohne Stand „Noch keine“, sonst „Keine passenden“', () => {
    expect(emptyKind(0)).toBe('empty')
    expect(emptyKind(2)).toBe('noMatch')
    expect(de.workContexts[emptyKind(0)]).toBe('Noch keine Arbeitsstände')
    expect(en.workContexts[emptyKind(3)]).toBe('No matching work contexts')
  })
})

describe('Liste mit Lebenszyklus (M15, Ticket 57)', () => {
  it('nimmt Zustand und Verknüpfungen aus der Zusammenfassung und filtert danach', () => {
    const paused = { ...alpha, state: 'paused' as const, links: 3 }
    const done = { ...beta, state: 'completed' as const }
    const rows = workContextRows([paused, done, gamma], all, plainFacts(), texts(de))
    expect(rows.map(({ stateWord, links }) => `${stateWord} · ${links}`)).toEqual([
      'Abgeschlossen · Ohne Verknüpfung',
      'Aktiv · Ohne Verknüpfung',
      'Pausiert · 3 Verknüpfungen'
    ])
    const filtered = workContextRows([paused, done, gamma], { query: '', state: 'paused' }, plainFacts(), texts(en))
    expect(filtered.map(({ title, stateWord }) => [title, stateWord])).toEqual([['Git-Leiste', 'Paused']])
  })
  it('kennt vier Zustände, der Filter der regulären Liste nennt das Archiv nicht', () => {
    expect([...WORK_CONTEXT_STATES]).toEqual(['active', 'paused', 'completed', 'archived'])
    expect([...FILTER_STATES]).toEqual(['active', 'paused', 'completed'])
    for (const state of WORK_CONTEXT_STATES) expect(en.workContexts.states[state]).toBeTruthy()
  })
})

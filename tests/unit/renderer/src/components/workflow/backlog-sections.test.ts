import { describe, expect, it } from 'vitest'
import { collapsedSections, rememberCollapsed, toggled } from '../../../../../../src/renderer/src/components/workflow/backlog-sections'

function memory(initial?: string): { storage: Pick<Storage, 'getItem' | 'setItem'>; value: () => string | null } {
  let value: string | null = initial ?? null
  return { storage: { getItem: () => value, setItem: (_key, next) => void (value = next) }, value: () => value }
}

describe('eingeklappte Abschnitte des Feature Backlogs', () => {
  it('sind ohne Wahl alle offen', () => {
    expect(collapsedSections('C:/a', memory().storage)).toEqual([])
    expect(collapsedSections(undefined, memory().storage)).toEqual([])
    expect(collapsedSections('C:/a', undefined)).toEqual([])
  })

  it('bleiben je Umgebung erhalten, ohne die anderer Umgebungen zu ändern', () => {
    const { storage } = memory()
    rememberCollapsed('C:/a', ['epics'], storage)
    rememberCollapsed('C:/b', ['loose', 'epics'], storage)
    expect(collapsedSections('C:/a', storage)).toEqual(['epics'])
    expect(collapsedSections('C:/b', storage)).toEqual(['loose', 'epics'])
    rememberCollapsed('C:/a', [], storage)
    expect(collapsedSections('C:/a', storage)).toEqual([])
    expect(collapsedSections('C:/b', storage)).toEqual(['loose', 'epics'])
  })

  it('überstehen Müll im Speicher und einen Speicher, der nicht schreibt', () => {
    expect(collapsedSections('C:/a', memory('kein json').storage)).toEqual([])
    expect(collapsedSections('C:/a', memory('[1]').storage)).toEqual([])
    expect(collapsedSections('C:/a', memory('{"C:/a":["epics","anderes",3]}').storage)).toEqual(['epics'])
    const failing: Pick<Storage, 'getItem' | 'setItem'> = { getItem: () => null, setItem: () => { throw new Error('voll') } }
    expect(() => rememberCollapsed('C:/a', ['epics'], failing)).not.toThrow()
    expect(() => rememberCollapsed(undefined, ['epics'], failing)).not.toThrow()
  })

  it('klappen auf und zu', () => {
    expect(toggled([], 'epics')).toEqual(['epics'])
    expect(toggled(['epics', 'loose'], 'epics')).toEqual(['loose'])
  })
})

import { registeredArea } from '@tests/unit/renderer/src/frame/registered-area'
import { describe, expect, it } from 'vitest'
import { isCustomised, orderedAreas, placeArea, slotAt } from '@src/renderer/src/frame/ribbon-order'
import { RIBBON_AREAS, type RibbonArea } from '@src/shared/ribbon-areas'

describe('Reihenfolge des Ribbons (app-rahmen/77)', () => {
  it('ohne gemerkte Reihenfolge gilt die Vorgabe', () => {
    expect(orderedAreas([])).toEqual(RIBBON_AREAS)
    expect(isCustomised(orderedAreas([]), [])).toBe(false)
  })

  it('doppelte zählen einmal, fehlende Bereiche stehen am Ende', () => {
    const order = orderedAreas([registeredArea('studio').id, 'inbox', registeredArea('studio').id])
    expect(order).toHaveLength(RIBBON_AREAS.length)
    expect(order.slice(0, 3)).toEqual(['studio', 'inbox', 'workspace'])
    expect(isCustomised(order, [])).toBe(true)
    expect(isCustomised(RIBBON_AREAS, [registeredArea('studio').id])).toBe(true)
  })

  it('ein gemerktes „worktrees“ steht als Arbeitsstände an seiner Stelle; die Vorgabe von früher bleibt die Vorgabe (M15, 74)', () => {
    const before = [
      'workspace',
      'features',
      'inbox',
      'workflows',
      'explorer',
      'worktrees',
      registeredArea('studio').id
    ] as const
    expect(orderedAreas(before)).toEqual(RIBBON_AREAS)
    expect(orderedAreas([...before, registeredArea('monitor').id])).toEqual(RIBBON_AREAS)
    expect(orderedAreas([registeredArea('studio').id, ...before])).toEqual([
      'studio',
      'workspace',
      'features',
      'inbox',
      'workflows',
      'explorer',
      'workContexts',
      'whiteboards',
      'pull-requests',
      'azure-devops',
      'projectMap',
      'monitor'
    ])
    // Auch die ganze Vorgabe vor Azure DevOps (azure-devops/02).
    expect(orderedAreas(RIBBON_AREAS.filter((area: string) => area !== 'azure-devops'))).toEqual(RIBBON_AREAS)
    expect(isCustomised(orderedAreas(before), [])).toBe(false)
    expect(orderedAreas([registeredArea('studio').id, 'worktrees', 'workContexts'])).toEqual([
      'studio',
      'workContexts',
      ...RIBBON_AREAS.filter((area) => area !== registeredArea('studio').id && area !== 'workContexts')
    ])
  })

  it('die Vorgabe ohne Whiteboards nimmt den neuen Bereich an seinem Platz auf (whiteboards/08)', () => {
    const before = RIBBON_AREAS.filter((area) => area !== registeredArea('whiteboards').id)
    expect(before).toHaveLength(RIBBON_AREAS.length - 1)
    expect(orderedAreas(before)).toEqual(RIBBON_AREAS)
    expect(isCustomised(orderedAreas(before), [])).toBe(false)
  })

  it('setzt einen Bereich an eine Lücke, auch an den Anfang und ans Ende', () => {
    const order: RibbonArea[] = ['workspace', 'workflows', 'features', 'inbox']
    expect(placeArea(order, order, 'inbox', 0)).toEqual(['inbox', 'workspace', 'workflows', 'features'])
    expect(placeArea(order, order, 'workspace', 4)).toEqual(['workflows', 'features', 'inbox', 'workspace'])
    expect(placeArea(order, order, 'workspace', 2)).toEqual(['workflows', 'workspace', 'features', 'inbox'])
  })

  it('an der eigenen Stelle, außerhalb und für einen ausgeblendeten ändert sich nichts', () => {
    const order: RibbonArea[] = ['workspace', 'workflows', 'features']
    for (const slot of [1, 2, -1, 4]) expect(placeArea(order, order, 'workflows', slot)).toBeUndefined()
    expect(placeArea(order, ['workspace', 'features'], 'workflows', 0)).toBeUndefined()
  })

  it('überspringt ausgeblendete', () => {
    const order: RibbonArea[] = ['workspace', 'workflows', 'features', 'inbox']
    const visible: RibbonArea[] = ['workspace', 'features', 'inbox']
    expect(placeArea(order, visible, 'features', 0)).toEqual(['features', 'workspace', 'workflows', 'inbox'])
    expect(placeArea(order, visible, 'workspace', 2)).toEqual(['workflows', 'features', 'workspace', 'inbox'])
  })

  it('die Lücke unter dem Zeiger richtet sich nach der Mitte der Knöpfe', () => {
    const boxes = [0, 38, 76].map((top) => ({ top, height: 36 }))
    expect([5, 30, 60, 500].map((y) => slotAt(y, boxes))).toEqual([0, 1, 2, 3])
  })
})

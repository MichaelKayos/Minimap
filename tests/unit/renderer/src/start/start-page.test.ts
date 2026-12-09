import { describe, expect, it } from 'vitest'
import type { RecentEnvironment } from '../../../../../src/shared/environment'
import {
  ariaShortcut,
  indexAfterForget,
  needYouCount,
  nextEntryIndex,
  noEnvironments,
  overviewFailed,
  startCards,
  UNDO_MS
} from '../../../../../src/renderer/src/start/start-page'

const env = (name: string, extra: Partial<RecentEnvironment> = {}): RecentEnvironment => ({
  name,
  path: `/p/${name}`,
  openedAt: 1,
  ...extra
})

describe('startCards', () => {
  it('gibt ohne geladene Liste keine Karten', () => {
    expect(startCards(undefined, {})).toBeUndefined()
  })

  it('ordnet jeder Umgebung ihre Übersicht zu, falls es eine gibt', () => {
    const cards = startCards([env('a'), env('b')], { '/p/a': { count: 3, status: 'running' } })
    expect(cards?.map(({ environment }) => environment.name)).toEqual(['a', 'b'])
    expect(cards?.[0]?.overview).toEqual({ count: 3, status: 'running' })
    expect(cards?.[1]?.overview).toBeUndefined()
  })

  it('behält die Reihenfolge der Liste und lässt eine leere Liste leer', () => {
    expect(startCards([], {})).toEqual([])
  })
})

describe('needYouCount', () => {
  it('zählt nur Ordner mit einer Session, die dich braucht', () => {
    const cards = startCards([env('a'), env('b'), env('c')], {
      '/p/a': { count: 1, status: 'needs-you' },
      '/p/b': { count: 2, status: 'running' }
    })
    expect(needYouCount(cards)).toBe(1)
  })

  it('zählt einen fehlenden Ordner nicht, auch wenn die Übersicht es sagt', () => {
    const cards = startCards([env('a', { missing: true })], { '/p/a': { count: 1, status: 'needs-you' } })
    expect(needYouCount(cards)).toBe(0)
  })

  it('ist 0 ohne Karten', () => {
    expect(needYouCount(undefined)).toBe(0)
    expect(needYouCount([])).toBe(0)
  })
})

describe('nextEntryIndex', () => {
  it('geht mit den Pfeilen um einen Eintrag weiter', () => {
    expect(nextEntryIndex('ArrowDown', 1, 4)).toBe(2)
    expect(nextEntryIndex('ArrowUp', 2, 4)).toBe(1)
  })

  it('bleibt an den Enden stehen', () => {
    expect(nextEntryIndex('ArrowDown', 3, 4)).toBe(3)
    expect(nextEntryIndex('ArrowUp', 0, 4)).toBe(0)
  })

  it('springt mit Pos1 und Ende an die Enden', () => {
    expect(nextEntryIndex('Home', 2, 4)).toBe(0)
    expect(nextEntryIndex('End', 1, 4)).toBe(3)
  })

  it('lässt andere Tasten und einen Fokus außerhalb der Liste unberührt', () => {
    expect(nextEntryIndex('Tab', 1, 4)).toBeUndefined()
    expect(nextEntryIndex('Delete', 1, 4)).toBeUndefined()
    expect(nextEntryIndex('ArrowDown', -1, 4)).toBeUndefined()
  })
})

describe('indexAfterForget', () => {
  it('bleibt an der Stelle, beim letzten Eintrag geht es einen zurück', () => {
    expect(indexAfterForget(1, 3)).toBe(1)
    expect(indexAfterForget(3, 3)).toBe(2)
  })

  it('wird negativ, wenn nichts übrig ist (dann zählt „Rückgängig“)', () => {
    expect(indexAfterForget(0, 0)).toBe(-1)
  })
})

describe('ariaShortcut', () => {
  it('nennt die Tasten, wie aria-keyshortcuts sie kennt', () => {
    expect(ariaShortcut('Cmd+O')).toBe('Meta+O')
    expect(ariaShortcut('Ctrl+O')).toBe('Control+O')
  })
})

it('lässt „Rückgängig“ acht Sekunden', () => {
  expect(UNDO_MS).toBe(8000)
})

describe('noEnvironments', () => {
  it('gilt nur für eine geladene, leere Liste', () => {
    expect(noEnvironments(undefined)).toBe(false)
    expect(noEnvironments([])).toBe(true)
    expect(noEnvironments([env('a')])).toBe(false)
  })
})

describe('overviewFailed', () => {
  it('meldet fehlende Zahlen nur, wenn es Karten gibt, die sie zeigen würden', () => {
    const cards = startCards([env('a')], {})
    expect(overviewFailed(true, cards)).toBe(true)
    expect(overviewFailed(false, cards)).toBe(false)
    expect(overviewFailed(true, [])).toBe(false)
    expect(overviewFailed(true, undefined)).toBe(false)
  })
})

// Ticket 48: Bisherige Stände der Stilauswahl ohne DOM. Eine weitere Variante ändert in keiner Kombination eine
// fixierte Eigenschaft, eine Wiederherstellung ergibt einen neuen nummerierten Stand mit Herkunft, und eine neue
// Fassung übernimmt das Gemerkte nur für Richtungen, die es noch gibt.
import quick from '@fixtures/agent-driven-interactions/quick/style.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { STYLE_PROPERTIES, styleFrameSchema, type StyleProperty } from '@src/shared/interactions/quick/style'
import { carriedMemory, MAX_ROUNDS, restoreRound, withVariantRound } from '@src/renderer/src/interactions/style-rounds'
import {
  emptyMemory,
  nextVariant,
  switchDirection,
  togglePin,
  type StyleDraft
} from '@src/renderer/src/interactions/style-view'

const frame = v.parse(styleFrameSchema, quick.example.content)
const start = () => switchDirection(frame, undefined, emptyMemory(), 'studio')!

/** Alle Teilmengen der vier Eigenschaften. */
const subsets: StyleProperty[][] = Array.from({ length: 2 ** STYLE_PROPERTIES.length }, (_, mask) =>
  STYLE_PROPERTIES.filter((_, at) => mask & (1 << at))
)

describe('Stilauswahl: weitere Variante', () => {
  it.each(subsets.map((locked) => [locked.join(',') || '–', locked] as const))(
    'ändert bei fixiert %s keine fixierte Eigenschaft und höchstens eine freie',
    (_name, locked) => {
      const draft: StyleDraft = { ...start().draft, locked }
      let current = draft
      for (let round = 0; round < 5; round++) {
        const next = nextVariant(current)
        if (locked.length === STYLE_PROPERTIES.length) {
          expect(next).toBeUndefined()
          return
        }
        for (const property of locked) expect(next?.[property]).toBe(draft[property])
        const changed = STYLE_PROPERTIES.filter((property) => next?.[property] !== current[property])
        expect(changed).toHaveLength(1)
        current = next!
      }
    }
  )
})

describe('Stilauswahl: bisherige Stände', () => {
  it('merkt Ausgang und Variante als Stände 1 und 2, eine weitere Variante als Stand 3', () => {
    const { draft, memory } = start()
    const second = nextVariant(draft)!
    const once = withVariantRound(memory, draft, second)
    expect(once.rounds?.map(({ n, layout }) => [n, layout])).toEqual([
      [1, 'dashboard'],
      [2, 'editorial']
    ])
    const third = nextVariant(second)!
    expect(withVariantRound(once, second, third).rounds?.map(({ n }) => n)).toEqual([1, 2, 3])
  })

  it('stellt Stand 1 als neuen Stand 3 her, mit Herkunft, Fixierungen von damals und Kommentar von jetzt', () => {
    const { draft, memory } = start()
    const fixed: StyleDraft = { ...draft, locked: ['palette'] }
    const later: StyleDraft = { ...nextVariant(fixed)!, locked: [], comment: 'Jetzt' }
    const rounds = withVariantRound(memory, fixed, later)
    const restored = restoreRound(rounds, later, 1)!
    expect(restored.draft).toMatchObject({ layout: 'dashboard', locked: ['palette'], comment: 'Jetzt' })
    expect(restored.memory.rounds?.map(({ n, restoredFrom }) => [n, restoredFrom])).toEqual([
      [1, undefined],
      [2, undefined],
      [3, 1]
    ])
    // Stand 1 bleibt, wie er war: Wiederherstellen überschreibt nichts.
    expect(restored.memory.rounds?.[0]).toEqual(rounds.rounds?.[0])
    expect(restoreRound(rounds, later, 9)).toBeUndefined()
  })

  it(`merkt höchstens ${MAX_ROUNDS} Stände`, () => {
    let { draft, memory } = start()
    for (let round = 0; round < MAX_ROUNDS + 5; round++) {
      const next = nextVariant(draft)!
      memory = withVariantRound(memory, draft, next)
      draft = next
    }
    expect(memory.rounds).toHaveLength(MAX_ROUNDS)
    expect(memory.rounds?.at(-1)?.n).toBe(MAX_ROUNDS + 6)
  })
})

describe('Stilauswahl: Übertrag auf eine neue Fassung', () => {
  it('behält Entwürfe, gemerkten Stand und Stände nur für Richtungen der neuen Fassung', () => {
    const { draft, memory } = start()
    const moved = switchDirection(frame, draft, togglePin(memory, { ...draft }), 'grid')!
    const withRounds = withVariantRound(moved.memory, draft, nextVariant(draft)!)
    const same = carriedMemory(frame, withRounds)
    expect(same).toEqual(withRounds)
    const fewer = { ...frame, directions: frame.directions.filter((direction) => direction.id !== 'studio') }
    expect(carriedMemory(fewer, withRounds)).toEqual({ edits: {} })
  })
})

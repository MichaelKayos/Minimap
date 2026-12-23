/**
 * Entwürfe über eine neue Fassung hinweg (agent-driven-interactions/17): ein gemeinsamer Weg für Auswahl,
 * Compose-Baum, Stilauswahl und Fragerunde. Unberührte Eingaben bleiben, geänderte Abschnitte, neue Quellenstände
 * und geänderte Empfehlungen markieren die betroffenen Werte zur erneuten Prüfung.
 */
import { describe, expect, it } from 'vitest'
import { carryDraft } from '@src/shared/interactions/draft-carry'
import { reviseInteraction, type Interaction } from '@src/shared/interactions/interaction'
import { evaluatePath } from '@src/shared/interactions/paths'
import { modelOf } from '@src/shared/interactions/quick/grilling-steps'
import { frameQuestionOf } from '@src/shared/interactions/frame-question'
import compose from '@fixtures/agent-driven-interactions/quick/compose.json'
import composeData from '@fixtures/agent-driven-interactions/quick/compose-data.json'
import grilling from '@fixtures/agent-driven-interactions/quick/grilling.json'
import style from '@fixtures/agent-driven-interactions/quick/style.json'
import { choiceArgs, ok, opened, T0 } from './interactions.testutil'

type Json = Record<string, unknown>
const clone = <T>(value: T): T => structuredClone(value)

/** Die nächste Fassung mit dem geänderten Inhalt. */
const next = (interaction: Interaction, change: (content: Json) => void): Interaction => {
  const content = clone(interaction.content) as Json
  change(content)
  return ok(reviseInteraction(interaction, { baseVersion: interaction.version, content: content as never }, T0))
}

describe('Auswahl über eine neue Fassung', () => {
  const first = opened(choiceArgs)

  it('behält die Option, wenn nur eine andere sich ändert', () => {
    const second = next(first, (content) => {
      ;(content['options'] as Json[])[1]!['label'] = 'Alle im Team'
    })
    expect(carryDraft(first, second, { version: 1, optionId: 'pilot' })).toEqual({ version: 2, optionId: 'pilot' })
  })

  it('markiert die Option bei geänderter Beschriftung oder Empfehlung', () => {
    const relabelled = next(first, (content) => {
      ;(content['options'] as Json[])[0]!['label'] = 'Fünf Personen'
    })
    expect(carryDraft(first, relabelled, { version: 1, optionId: 'pilot' })).toEqual({
      version: 2,
      optionId: 'pilot',
      recheck: ['pilot']
    })
    const recommended = next(first, (content) => void (content['recommendedId'] = 'all'))
    expect(carryDraft(first, recommended, { version: 1, optionId: 'pilot' })?.recheck).toEqual(['pilot'])
  })

  it('verwirft eine Option, die die neue Fassung nicht mehr anbietet', () => {
    const second = next(first, (content) => {
      content['options'] = [(content['options'] as Json[])[1], { id: 'later', label: 'Später' }]
    })
    expect(carryDraft(first, second, { version: 1, optionId: 'pilot' })).toBeUndefined()
  })

  it('nimmt nur einen Entwurf der Fassung davor', () => {
    const second = next(first, () => undefined)
    expect(carryDraft(first, second, { version: 3, optionId: 'pilot' })).toBeUndefined()
  })
})

describe('Compose-Baum über eine neue Fassung', () => {
  const first = opened({ ...compose.example, requestKey: 'c-1' })
  const values = { track: 'stable', share: 40, days: 7 }

  it('ersetzt nur das geänderte Blatt; die anderen Werte bleiben ohne Markierung', () => {
    const second = next(first, (content) => {
      const plan = (content['children'] as Json[])[1]!
      const rollout = (plan['steps'] as Json[])[1]!
      ;(rollout['children'] as Json[])[0]!['max'] = 50
    })
    expect(carryDraft(first, second, { version: 1, values })).toEqual({ version: 2, values, recheck: ['share'] })
  })

  it('markiert die Blätter eines Schritts, dessen Beschriftung sich ändert', () => {
    const second = next(first, (content) => {
      const plan = (content['children'] as Json[])[1]!
      ;(plan['steps'] as Json[])[1]!['label'] = 'Verteilen'
    })
    expect(carryDraft(first, second, { version: 1, values })?.recheck).toEqual(['share', 'days'])
  })

  it('verwirft einen Wert, der nicht mehr passt, und behält die übrigen', () => {
    const second = next(first, (content) => {
      const plan = (content['children'] as Json[])[1]!
      const rollout = (plan['steps'] as Json[])[1]!
      ;(rollout['children'] as Json[])[1]!['max'] = 5
    })
    const carried = carryDraft(first, second, { version: 1, values })
    expect(carried?.values).toEqual({ track: 'stable', share: 40 })
    expect(carried?.recheck).toBeUndefined()
  })

  it('markiert nach einem neuen Quellenstand die Antworten neben den Daten', () => {
    const data = opened({ ...composeData.example, requestKey: 'd-1' })
    const second = next(data, (content) => {
      const table = (content['children'] as Json[])[0]!
      ;(table['sources'] as Json[])[0]!['revision'] = 'r8'
    })
    expect(carryDraft(data, second, { version: 1, values: { next: 'search' } })).toEqual({
      version: 2,
      values: { next: 'search' },
      recheck: ['next']
    })
  })

  it('behält Markierungen einer früheren Fassung, solange der Wert bleibt', () => {
    const second = next(first, (content) => void (content['title'] = 'Release 2'))
    const carried = carryDraft(first, second, { version: 1, values, recheck: ['days', 'gone'] })
    expect(carried).toEqual({ version: 2, values, recheck: ['days'] })
  })
})

describe('Stilauswahl über eine neue Fassung (Lücke aus 47)', () => {
  const first = opened({ ...style.example, requestKey: 's-1' })
  const values = clone(style.answer) as never

  it('behält den ganzen Entwurf samt Fixierungen und markiert ihn bei geändertem Modell', () => {
    const same = next(first, () => undefined)
    expect(carryDraft(first, same, { version: 1, values })).toEqual({ version: 2, values })
    const changed = next(first, (content) => {
      ;(content['directions'] as Json[])[1]!['label'] = 'Zeitung'
    })
    expect(carryDraft(first, changed, { version: 1, values })).toEqual({ version: 2, values, recheck: ['values'] })
  })

  // Ticket 48: Statt den Entwurf samt Fixierungen zu verwerfen, wechselt er auf die erste Richtung; fixierte Werte,
  // Bezug und Kommentar bleiben, und der Entwurf ist zur erneuten Prüfung markiert.
  it('setzt den Entwurf auf die erste Richtung um, wenn seine Richtung fehlt, und behält die Fixierungen', () => {
    const changed = next(first, (content) => {
      content['directions'] = (content['directions'] as Json[]).filter((item) => item['id'] !== 'journal')
    })
    expect(carryDraft(first, changed, { version: 1, values })).toEqual({
      version: 2,
      values: { ...style.answer, directionId: 'studio', layout: 'dashboard', typeface: 'sans', density: 'normal' },
      recheck: ['values']
    })
  })
})

describe('Fragerunde über eine neue Fassung (Lücke aus 15)', () => {
  it('trägt die Runde weiter; eine geänderte Empfehlung zeigt die Antwort als veraltet', () => {
    const first = opened({ ...grilling.example, requestKey: 'g-1' })
    const round = {
      branches: {
        active: {
          audience: {
            answers: { option: 'pilot' },
            confirmed: true,
            basis: { prerequisites: {}, recommendation: 'pilot' }
          }
        },
        inactive: {}
      },
      skipped: [],
      step: 'audience'
    }
    const second = next(first, (content) => {
      ;(content['steps'] as Json[])[0]!['recommendedId'] = 'all'
    })
    const carried = carryDraft(first, second, { version: 1, round })
    expect(carried).toEqual({ version: 2, round })
    const model = modelOf(frameQuestionOf(second)!.grilling!)
    const path = evaluatePath(model, { step: 'audience', branches: round.branches })
    expect(path.questions['audience']).toEqual({ status: 'stale', cause: 'recommendation_changed' })
  })
})

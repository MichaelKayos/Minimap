/**
 * Markierungen mit Kommentar (agent-driven-interactions/18, Q21, bedienung.md „Prüfen und überarbeiten“): Der Rahmen
 * legt sie ohne Mithilfe der Seite an, jede gehört zu ihrer Fassung. Eine Markierung einer früheren Fassung bleibt an
 * ihrem Ziel, solange es dasselbe gibt; fehlt es, ist sie verwaist und bleibt in der Liste. Nichts wird verschoben.
 */
import { describe, expect, it } from 'vitest'
import {
  anchorText,
  annotationProblem,
  annotationsOf,
  readAnchor,
  type AnnotationAnchor
} from '@src/shared/interactions/annotations'
import { reviseInteraction, withEvent, type Interaction } from '@src/shared/interactions/interaction'
import { CONTRACT_VERSION } from '@src/shared/interactions/events'
import compose from '@fixtures/agent-driven-interactions/quick/compose.json'
import { choiceArgs, eid, ok, opened, T0 } from './interactions.testutil'

type Json = Record<string, unknown>

const customArgs = {
  requestKey: 'page-1',
  content: {
    type: 'custom',
    html: '<!doctype html><button>Weiter</button>',
    question: {
      id: 'q',
      options: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' }
      ]
    }
  }
}

/** Ein Ereignis `feedback` der aktuellen Fassung mit Anker und Kommentar. */
function feedback(
  interaction: Interaction,
  anchor: string,
  comment = 'Zu eng',
  id = `e${interaction.events.length + 1}`
) {
  return withEvent(interaction, {
    contract: CONTRACT_VERSION,
    interactionId: interaction.id,
    version: interaction.version,
    sequence: interaction.events.length + 1,
    eventId: eid(id),
    kind: 'feedback',
    payload: { anchor, comment }
  })
}

const next = (interaction: Interaction, change: (content: Json) => void): Interaction => {
  const content = structuredClone(interaction.content) as Json
  change(content)
  return ok(reviseInteraction(interaction, { baseVersion: interaction.version, content: content as never }, T0))
}

describe('Anker als Text des Ereignisses', () => {
  const anchors: AnnotationAnchor[] = [
    { kind: 'page' },
    { kind: 'section', sectionId: 'pilot' },
    { kind: 'point', x: 120, y: 340, width: 1280, height: 800 }
  ]

  it('liest jeden Anker so zurück, wie er geschrieben wurde', () => {
    for (const anchor of anchors) expect(readAnchor(anchorText(anchor))).toEqual(anchor)
  })

  it('liest die Zeile eines Datenknotens (Ticket 37) als eigenen Anker', () => {
    expect(readAnchor('tabelle/zeile-2')).toEqual({ kind: 'row', anchor: 'tabelle/zeile-2' })
  })

  it('liest unbekannte Texte nicht', () => {
    expect(readAnchor('point:a,b@1x1')).toBeUndefined()
    expect(readAnchor('section:')).toBeUndefined()
    expect(readAnchor('irgendwas')).toBeUndefined()
  })

  it('bleibt unter der Länge, die das Ereignis erlaubt', () => {
    expect(anchorText({ kind: 'point', x: 99_999, y: 99_999, width: 99_999, height: 99_999 }).length).toBeLessThan(200)
  })
})

describe('Welcher Anker zur gezeigten Fassung passt', () => {
  it('nimmt die ganze Seite und einen vorhandenen Abschnitt eines Bausteins an', () => {
    const choice = opened(choiceArgs)
    expect(annotationProblem(choice, { kind: 'page' })).toBeUndefined()
    expect(annotationProblem(choice, { kind: 'section', sectionId: 'pilot' })).toBeUndefined()
  })

  it('weist einen Abschnitt ab, den der Inhalt nicht kennt', () => {
    expect(annotationProblem(opened(choiceArgs), { kind: 'section', sectionId: 'fehlt' })).toEqual({
      reason: 'invalid_input',
      path: '/anchor'
    })
  })

  it('nimmt eine Stelle nur auf einer Custom-Seite an, und nur im Bild', () => {
    const page = opened(customArgs)
    expect(annotationProblem(page, { kind: 'point', x: 10, y: 20, width: 800, height: 600 })).toBeUndefined()
    expect(annotationProblem(page, { kind: 'point', x: 900, y: 20, width: 800, height: 600 })?.reason).toBe(
      'invalid_input'
    )
    expect(annotationProblem(opened(choiceArgs), { kind: 'point', x: 1, y: 1, width: 10, height: 10 })?.reason).toBe(
      'invalid_input'
    )
  })

  it('weist auf einer Custom-Seite einen Abschnitt ab: Der Rahmen kennt ihre Elemente nicht', () => {
    expect(annotationProblem(opened(customArgs), { kind: 'section', sectionId: 'a' })?.reason).toBe('invalid_input')
  })
})

describe('Markierungen über Fassungen', () => {
  it('zeigt die Markierungen der gezeigten Fassung an ihrem Ziel', () => {
    const marked = feedback(opened(choiceArgs), 'section:pilot')
    expect(annotationsOf(marked)).toEqual([
      { eventId: 'e1', version: 1, anchor: { kind: 'section', sectionId: 'pilot' }, comment: 'Zu eng' }
    ])
  })

  it('behält eine Markierung an ihrem Ziel, wenn die neue Fassung es noch hat', () => {
    const marked = feedback(opened(choiceArgs), 'section:pilot')
    const second = next(marked, (content) => void ((content['options'] as Json[])[1]!['label'] = 'Alle'))
    expect(annotationsOf(second)[0]).toMatchObject({ version: 1, anchor: { sectionId: 'pilot' } })
    expect(annotationsOf(second)[0]).not.toHaveProperty('orphaned')
  })

  it('macht eine Markierung zur verwaisten, wenn ihr Ziel fehlt, statt sie zu verschieben', () => {
    const marked = feedback(opened({ requestKey: 'free-1', content: choiceArgs.content }), 'section:pilot')
    const second = next(marked, (content) => {
      content['options'] = [
        { id: 'small', label: 'Kleine Gruppe' },
        { id: 'all', label: 'Alle Nutzer' }
      ]
    })
    expect(annotationsOf(second)).toEqual([
      {
        eventId: 'e1',
        version: 1,
        anchor: { kind: 'section', sectionId: 'pilot' },
        comment: 'Zu eng',
        orphaned: true
      }
    ])
  })

  it('lässt eine Stelle auf einer Custom-Seite in einer neuen Fassung verwaisen: Ohne die Seite ist ihr Ziel nicht prüfbar', () => {
    const page = feedback(opened(customArgs), 'point:10,20@800x600')
    expect(annotationsOf(page)[0]).not.toHaveProperty('orphaned')
    const second = next(page, (content) => void (content['html'] = '<!doctype html><p>Neu</p>'))
    expect(annotationsOf(second)[0]).toMatchObject({ version: 1, orphaned: true })
  })

  it('behält die ganze Seite über jede Fassung', () => {
    const page = feedback(opened(customArgs), 'page')
    const second = next(page, (content) => void (content['html'] = '<!doctype html><p>Neu</p>'))
    expect(annotationsOf(second)[0]).not.toHaveProperty('orphaned')
  })

  it('lässt einen umbenannten Abschnitt des Baums verwaisen', () => {
    const tree = opened({ ...compose.example, requestKey: 'tree-1' })
    const marked = feedback(tree, 'section:track')
    const second = next(marked, (content) => void ((content['children'] as Json[])[0]!['id'] = 'kanal'))
    expect(annotationsOf(second)[0]).toMatchObject({ orphaned: true })
  })

  it('übergeht Ereignisse anderer Arten', () => {
    const answered = withEvent(opened(choiceArgs), {
      contract: CONTRACT_VERSION,
      interactionId: opened(choiceArgs).id,
      version: 1,
      sequence: 1,
      eventId: eid('e1'),
      kind: 'request',
      payload: { action: 'refine' }
    })
    expect(annotationsOf(answered)).toEqual([])
  })
})

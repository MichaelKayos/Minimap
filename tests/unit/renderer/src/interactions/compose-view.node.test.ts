// Ticket 11: Was der Rahmen an einem Compose-Baum ableitet: ob Senden geht, die sofortige Auswahl, die Reihenfolge
// eines Rankings und die Vorschau als Wörter.
import access from '@fixtures/agent-driven-interactions/quick/access.json'
import api from '@fixtures/agent-driven-interactions/quick/api.json'
import budget from '@fixtures/agent-driven-interactions/quick/budget.json'
import compose from '@fixtures/agent-driven-interactions/quick/compose.json'
import failure from '@fixtures/agent-driven-interactions/quick/failure.json'
import impact from '@fixtures/agent-driven-interactions/quick/impact.json'
import matrix from '@fixtures/agent-driven-interactions/quick/matrix.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import {
  hasDraft,
  movedOrder,
  orderOf,
  withChoice,
  composePreviewOf
} from '@src/renderer/src/interactions/compose-view'
import { technicalOf } from '@src/renderer/src/interactions/frame-words'
import { interactions as words } from '@src/shared/i18n/de/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { sid } from '@tests/fakes/session-id'
import { composeNodesSchema, leavesOf, type ComposeValues } from '@src/shared/interactions/quick/compose-tree'
import { quickFrameOf } from '@src/shared/interactions/quick/read'

const tree = v.parse(composeNodesSchema, compose.example.content.children)
const item: FrameItem = {
  interactionId: 'i1',
  version: 1,
  sessionId: sid('s1'),
  state: 'pending',
  block: 'compose',
  question: { id: 'values', text: 'Release planen', options: [] },
  compose: tree
}
const ranking = leavesOf(tree).find((leaf) => leaf.kind === 'ranking')!

describe('compose-view', () => {
  it('lässt erst senden, wenn alle Pflichtblätter einen Wert haben', () => {
    expect(hasDraft(item)).toBe(false)
    expect(hasDraft({ ...item, values: { track: 'beta' } })).toBe(false)
    expect(hasDraft({ ...item, values: compose.answer })).toBe(true)
    expect(hasDraft({ ...base(), draft: 'a' })).toBe(true)
  })

  it('setzt eine Auswahl sofort: Option oder Wert eines Blatts zu den übrigen', () => {
    expect(withChoice(base(), { optionId: 'a' }).draft).toBe('a')
    const next = withChoice({ ...item, values: { track: 'beta' } }, { leafId: 'share', value: 30 })
    expect(next.values).toEqual({ track: 'beta', share: 30 })
  })

  it('zeigt die Reihenfolge des Agenten, bis eine gewählt ist, und verschiebt nur innerhalb der Liste', () => {
    expect(orderOf(ranking as never, undefined)).toEqual(['mac', 'win', 'linux'])
    expect(orderOf(ranking as never, { platforms: ['linux', 'mac', 'win'] })).toEqual(['linux', 'mac', 'win'])
    expect(movedOrder(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c'])
    expect(movedOrder(['a', 'b', 'c'], 2, 1)).toBeUndefined()
    expect(movedOrder(['a', 'b', 'c'], 0, -1)).toBeUndefined()
  })

  it('zeigt die Vorschau als Wörter und die technische Antwort gleich dem Nutzschema', () => {
    const done = { ...item, values: compose.answer }
    expect(composePreviewOf(done, words)).toBe(
      'Welcher Kanal?: Beta · Plattformen nach Priorität: Windows · macOS · Linux · Anteil der Nutzer: 30 %'
    )
    expect(composePreviewOf(item, words)).toBeUndefined()
    expect(JSON.parse(technicalOf(done) ?? '{}')).toMatchObject({ kind: 'answer', payload: compose.answer })
    expect(technicalOf({ ...item, values: { track: 'beta' } })).toBeUndefined()
  })

  it('nennt die Werte der Blätter eigener Kurztypen als Wörter: Strategie, Regel, Stufen, Ausgang, Gewichte, Plan', () => {
    const previewFor = (content: { type: string }, values: ComposeValues) => {
      const frame = quickFrameOf(content)!
      return composePreviewOf({ ...item, question: frame.question, compose: frame.compose!, values }, words)
    }
    expect(previewFor(failure.example.content, { strategy: 'retry', retries: 2 })).toBe(
      'strategy: Wiederholen · retries: 2'
    )
    expect(previewFor(api.example.content, { policy: 'version', note: ' CLI zuerst ' })).toBe(
      'policy: Neue Version einführen · note: CLI zuerst'
    )
    expect(previewFor(access.example.content, { grants: ['read'] })).toBe('grants: Kein Zugriff 6')
    expect(previewFor(impact.example.content, { rootId: 'parser', testIds: ['preview', 'report'] })).toBe(
      'rootId: CSV-Parser · testIds: preview · report'
    )
    expect(previewFor(matrix.example.content, { variantId: 'rewrite', weights: ['2', '4', '3'] })).toBe(
      'weights: Wie vorgeschlagen · variantId: Parser ersetzen'
    )
    expect(previewFor(budget.example.content, { minutes: 90, taskIds: ['fix', 'repro'] })).toBe(
      'minutes: 90 · taskIds: 1. Parser korrigieren · 2. Importfehler nachstellen'
    )
  })
})

function base(): FrameItem {
  const { compose: _tree, ...choice } = item
  return { ...choice, block: 'choice', question: { id: 'optionId', text: 'Q', options: [{ id: 'a', label: 'A' }] } }
}

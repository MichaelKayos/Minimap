// Ticket 52: Der Terminal-Link öffnet für jeden der 13 Basistypen nur die eigene, bekannte Seite der Session, deren
// Terminal ihn zeigt. Die Seite entsteht aus dem Beispiel in get_docs `quick/<typ>` und steht im Rahmen wie im Chat
// (`frameItemOf`). Fehlerfälle: fremde Session, unbekannte ID, Link mit weiterem Pfad; eine geschlossene Seite öffnet
// trotzdem und zeigt nur, was war.
import { describe, expect, it } from 'vitest'
import { linkTarget } from '@src/renderer/src/interactions/terminal-target'
import { readDoc } from '@src/shared/interactions/docs'
import { frameItemOf } from '@src/shared/interactions/frame'
import { closeInteraction, openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { interactionLink } from '@src/shared/interactions/terminal-link'
import { isRecord } from '@src/shared/util/as-object'
import { eid, iid, ok, otherSession, owner } from '../../../shared/interactions/interactions.testutil'

const BASE_TYPES = [
  'choice',
  'budget',
  'scope',
  'sources',
  'matrix',
  'batch',
  'bug',
  'handoff',
  'grilling',
  'quiz',
  'report',
  'style',
  'architecture'
] as const

/** Die Seite aus dem kopierbaren Aufruf in get_docs. */
function pageOf(type: string, id: string) {
  const doc = readDoc(`quick/${type}`)
  const example = 'value' in doc && isRecord(doc.value['example']) ? doc.value['example'] : {}
  const call = isRecord(example['call']) && isRecord(example['call']['arguments']) ? example['call']['arguments'] : {}
  return openInteraction(iid(id), owner, ok(readCreateRequest(call)))
}

describe.each(BASE_TYPES)('Terminal-Link für %s', (type) => {
  it('öffnet nur in der eigenen Session und nur eine bekannte Seite', () => {
    const interaction = pageOf(type, `i-${type}`)
    const item = frameItemOf(interaction)
    if (!item) throw new Error(`kein Baustein für ${type}`)
    expect(item.block).toBe(type)
    const link = interactionLink(interaction.id)
    expect(linkTarget([item], owner.sessionId, link)).toEqual({ item })
    expect(linkTarget([item], otherSession.sessionId, link)).toEqual({ reason: 'other-session' })
    expect(linkTarget([item], owner.sessionId, interactionLink(iid('i-fremd')))).toEqual({ reason: 'unknown' })
    expect(linkTarget([item], owner.sessionId, `${link}/weiter`)).toEqual({ reason: 'unknown' })
  })

  it('eine geschlossene Seite öffnet weiter in ihrer Session', () => {
    const interaction = pageOf(type, `i-${type}`)
    const closed = closeInteraction(interaction, { revision: interaction.revision, reason: 'cancelled' }, eid('c1'))
    if ('reason' in closed) throw new Error(closed.reason)
    const item = frameItemOf(closed.interaction)
    if (!item) throw new Error(`kein Baustein für ${type}`)
    expect(item.state).toBe('closed')
    expect(linkTarget([item], owner.sessionId, interactionLink(interaction.id))).toEqual({ item })
  })
})

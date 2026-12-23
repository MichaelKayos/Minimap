// Ticket 35: Der Rahmen bietet je Netzaufruf nur die Entscheidungen seiner Methode und zeigt alle Daten, die er sendet.
import { describe, expect, it } from 'vitest'
import { networkChoicesOf, networkDataOf } from '@src/renderer/src/interactions/network-words'
import type { NetworkAccessItem } from '@src/shared/interactions/network-access'

const get: NetworkAccessItem = {
  id: 'stand',
  purpose: 'Stand zeigen',
  method: 'GET',
  url: 'https://api.example.com/stand',
  decision: 'ask'
}
const post: NetworkAccessItem = {
  ...get,
  id: 'melden',
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: '{"wahl":"a"}'
}

describe('Netzaufrufe im Rahmen', () => {
  it('bietet bei GET ablehnen, einmal und bis Widerruf, bei ändernden Anfragen nur ablehnen und einmal', () => {
    expect(networkChoicesOf(get)).toEqual(['deny', 'once', 'interaction'])
    expect(networkChoicesOf(post)).toEqual(['deny', 'once'])
  })

  it('eine Entscheidung lässt sich nur widerrufen', () => {
    expect(networkChoicesOf({ ...get, decision: 'interaction' })).toEqual(['revoke'])
    expect(networkChoicesOf({ ...post, decision: 'deny' })).toEqual(['revoke'])
  })

  it('zeigt Kopfzeilen und Körper, ohne beides nichts', () => {
    expect(networkDataOf(post)).toEqual(['content-type: application/json', '{"wahl":"a"}'])
    expect(networkDataOf(get)).toEqual([])
  })
})

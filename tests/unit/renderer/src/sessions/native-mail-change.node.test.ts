import { describe, expect, it } from 'vitest'
import type { SessionId } from '@src/shared/brands'
import type { MailState } from '@src/shared/sessions/native-mail'
import { mailChange } from '@src/renderer/src/sessions/native-mail-change'

const mine = 's1' as SessionId
const state: MailState = { jobs: [], supported: true, unavailable: [] }
const here = { sessionId: mine, ready: true, open: false }

describe('mailChange', () => {
  it('ein Stand einer anderen Session oder vor der Bereitschaft zählt nicht', () => {
    expect(mailChange({ sessionId: 's2' as SessionId, mail: { value: state } }, here)).toEqual({ kind: 'ignore' })
    expect(mailChange({ sessionId: mine, mail: { value: state } }, { ...here, ready: false })).toEqual({
      kind: 'ignore'
    })
  })

  it('lädt oder ist das Feld offen, liest es neu', () => {
    expect(mailChange({ sessionId: mine, mail: { value: state } }, { ...here, open: true })).toEqual({ kind: 'reload' })
  })

  it('sonst übernimmt es den Stand; nennt der Kern einen Grund, ohne Stand', () => {
    expect(mailChange({ sessionId: mine, mail: { value: state } }, here)).toEqual({ kind: 'adopt', state })
    expect(mailChange({ sessionId: mine, mail: { reason: 'missing' } }, here)).toEqual({
      kind: 'adopt',
      state: undefined
    })
  })
})

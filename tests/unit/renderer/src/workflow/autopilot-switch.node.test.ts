import { describe, expect, it } from 'vitest'
import {
  autopilotRefusal,
  autopilotRefusalText,
  epicSwitchState,
  keepsAfterWrite,
  keepsPending,
  shownAutopilot,
  type AutopilotOutcome
} from '@src/renderer/src/workflow/autopilot-switch'

/** Der Schalter „Autopilot“ an Feature und Epic (workflow-board/62, Q116). */

const wanted = { on: true }
const saved: AutopilotOutcome = { kind: 'saved' }

describe('shownAutopilot', () => {
  it('zeigt den gewollten Wert, ohne ihn den gespeicherten', () => {
    expect(shownAutopilot(wanted, false)).toBe(true)
    expect(shownAutopilot({ on: false }, true)).toBe(false)
    expect(shownAutopilot(undefined, true)).toBe(true)
  })
})

describe('keepsPending', () => {
  it('hält den Wert, solange geschrieben wird, auch wenn das Board anderes zeigt', () => {
    expect(keepsPending(wanted, { autopilot: false }, true)).toBe(true)
    expect(keepsPending(wanted, undefined, true)).toBe(true)
  })

  it('gibt ihn ab, sobald das Board ihn zeigt', () => {
    expect(keepsPending(wanted, { autopilot: true }, false)).toBe(false)
  })

  it('hält ihn bei einem Stand ohne ihn, auch einem mit neuer spec.md (etwa vom Schreiben davor)', () => {
    expect(keepsPending(wanted, { autopilot: false }, false)).toBe(true)
  })

  it('gibt ihn ab, wenn es das Feature nicht mehr gibt', () => {
    expect(keepsPending(wanted, undefined, false)).toBe(false)
  })
})

describe('keepsAfterWrite', () => {
  const stale = { autopilot: false }

  it('hält den Wert nach dem Speichern, bis das Board ihn zeigt', () => {
    expect(keepsAfterWrite(wanted, saved, stale, false)).toBe(true)
    expect(keepsAfterWrite(wanted, saved, { autopilot: true }, false)).toBe(false)
  })

  it('gibt ihn ab, wenn das Schreiben scheitert: Dann gilt der gespeicherte', () => {
    expect(keepsAfterWrite(wanted, { kind: 'changed' }, stale, false)).toBe(false)
    expect(keepsAfterWrite(wanted, { kind: 'unreachable' }, stale, false)).toBe(false)
  })

  it('hält ihn, wenn danach noch ein Schreiben wartet, auch nach einem gescheiterten', () => {
    expect(keepsAfterWrite(wanted, { kind: 'refused', reason: 'gone' }, stale, true)).toBe(true)
  })
})

describe('autopilotRefusal', () => {
  const of = (...outcomes: [string, AutopilotOutcome][]) => outcomes.map(([feature, outcome]) => ({ feature, outcome }))

  it('ist leer, wenn alle geschrieben sind', () => {
    expect(autopilotRefusal(of(['a', saved], ['b', saved]))).toBeUndefined()
    expect(autopilotRefusal([])).toBeUndefined()
  })

  it('nennt bei einem gescheiterten seinen Grund', () => {
    expect(autopilotRefusal(of(['a', saved], ['b', { kind: 'refused', reason: 'gone' }]))).toEqual({ reason: 'gone' })
    expect(autopilotRefusal(of(['b', { kind: 'refused', reason: 'outside' }]))).toEqual({ reason: 'outside' })
    expect(autopilotRefusal(of(['b', { kind: 'failed', reason: 'locked', entry: 'b/spec.md' }]))).toEqual({
      reason: 'file',
      problem: { reason: 'locked', entry: 'b/spec.md' }
    })
  })

  it('nennt die Features, wenn mehrere scheitern oder eines sich geändert hatte', () => {
    expect(autopilotRefusal(of(['a', { kind: 'changed' }]))).toEqual({ reason: 'notSaved', features: ['a'] })
    expect(
      autopilotRefusal(of(['a', { kind: 'changed' }], ['b', saved], ['c', { kind: 'refused', reason: 'gone' }]))
    ).toEqual({ reason: 'notSaved', features: ['a', 'c'] })
  })

  it('kam die Anfrage nicht an, sagt es das', () => {
    expect(autopilotRefusal(of(['a', { kind: 'unreachable' }], ['b', { kind: 'unreachable' }]))).toEqual({
      reason: 'unreachable'
    })
  })
})

describe('autopilotRefusalText', () => {
  const titleOf = (id: string) => id.toUpperCase()

  it('nennt jeden Grund als Satz aus dem Katalog', () => {
    expect(autopilotRefusalText({ reason: 'gone' }, titleOf)).toBe('Dieses Feature gibt es nicht mehr.')
    expect(autopilotRefusalText({ reason: 'outside' }, titleOf)).toBe(
      'Der Feature-Ordner liegt nicht im Ticket-Ordner.'
    )
    expect(autopilotRefusalText({ reason: 'unreachable' }, titleOf)).toMatch(/^Speichern gescheitert: /)
    expect(
      autopilotRefusalText({ reason: 'file', problem: { reason: 'locked', entry: 'a/spec.md' } }, titleOf)
    ).toMatch(/^Speichern gescheitert: .*a\/spec\.md/)
    expect(autopilotRefusalText({ reason: 'notSaved', features: ['a', 'b'] }, titleOf)).toContain(
      'Bei A, B blieb die spec.md unverändert'
    )
  })
})

describe('epicSwitchState', () => {
  it('ist an, wenn alle an sind, ohne Detail', () => {
    expect(epicSwitchState({ on: 3, of: 3 })).toEqual({ on: true, detail: undefined, disabled: false })
  })

  it('zeigt bei einigen „n/m“ und ist aus', () => {
    expect(epicSwitchState({ on: 1, of: 4 })).toEqual({ on: false, detail: '1/4', disabled: false })
  })

  it('ist aus ohne eingeschaltete, und gesperrt ohne Features', () => {
    expect(epicSwitchState({ on: 0, of: 2 })).toEqual({ on: false, detail: undefined, disabled: false })
    expect(epicSwitchState({ on: 0, of: 0 })).toEqual({ on: false, detail: undefined, disabled: true })
  })
})

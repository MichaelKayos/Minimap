import { describe, expect, it } from 'vitest'
import { subagentStatus } from '../../../../src/shared/sessions/subagent-status'

describe('Subagent-Status', () => {
  const running = { ended: false }
  const done = { ended: true }

  it('ist fertig, wenn meta.json oder Eltern-Transkript das Ende nennen', () => {
    expect(subagentStatus(done, undefined, true)).toBe('finished')
    expect(subagentStatus(done, undefined, false)).toBe('finished')
    expect(subagentStatus(running, { at: 1, ended: true }, false)).toBe('finished')
  })

  it('läuft ohne Ende, solange die Eltern-Session läuft', () => {
    expect(subagentStatus(running, undefined, true)).toBe('running')
    expect(subagentStatus(running, { at: 1, ended: false }, true)).toBe('running')
  })

  it('ist unbekannt, wenn die Eltern-Session weg ist', () => {
    expect(subagentStatus(running, undefined, false)).toBe('unknown')
  })
})

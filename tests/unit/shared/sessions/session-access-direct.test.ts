import { describe, expect, it } from 'vitest'
import { nextAccess, noAccess } from '@src/shared/sessions/session-access'
import { wid } from '@tests/fakes/connection'
import { sid } from '@tests/fakes/session-id'

const SIZE = { cols: 80, rows: 24 }

describe('session-access für direkte PTY-Sessions ohne attachId', () => {
  it('reserviert eine direkte neue Session und lässt nur ihr eigenes Fenster anhängen', () => {
    const id = sid('gem-1')
    let state = nextAccess(noAccess, {
      type: 'start-begin',
      start: 1,
      owner: wid(10),
      environment: '/repo',
      platform: 'posix'
    }).state

    state = nextAccess(state, {
      type: 'start-done',
      start: 1,
      session: { id, direct: true, launch: { root: '/repo', cwd: '/repo', model: 'gemini-4-neon-high' } }
    }).state

    // Fremdes Fenster wird abgewiesen.
    const foreign = nextAccess(state, {
      type: 'attach-begin',
      attempt: 1,
      sessionId: id,
      owner: wid(20),
      environment: '/repo'
    })
    expect(foreign.effects).toContainEqual({ kind: 'denied', attempt: 1, reason: 'reserved' })

    // Eigenes Fenster bekommt look-up mit direct: true und ohne attachId.
    const ownBegin = nextAccess(state, {
      type: 'attach-begin',
      attempt: 2,
      sessionId: id,
      owner: wid(10),
      environment: '/repo'
    })
    expect(ownBegin.effects).toContainEqual({ kind: 'look-up', attempt: 2, generation: 1, direct: true })

    const looked = nextAccess(ownBegin.state, { type: 'looked-up', attempt: 2, generation: 1 })
    expect(looked.effects).toContainEqual({
      kind: 'check',
      attempt: 2,
      generation: 1,
      direct: true,
      own: true,
      launch: { root: '/repo', cwd: '/repo', model: 'gemini-4-neon-high' }
    })

    const checked = nextAccess(looked.state, { type: 'checked', attempt: 2, generation: 1 })
    expect(checked.effects).toContainEqual({ kind: 'ready', attempt: 2, generation: 1 })

    const admitted = nextAccess(checked.state, { type: 'attach-admit', attempt: 2, generation: 1, size: SIZE })
    expect(admitted.effects).toContainEqual({ kind: 'spawn', sessionId: id, pty: 2, size: SIZE })
    expect(admitted.effects).toContainEqual({ kind: 'attach-admitted' })
    expect(admitted.state.terminals.attached[id]).toMatchObject({ sessionId: id, owner: wid(10) })
    expect(admitted.state.terminals.attached[id]?.attachId).toBeUndefined()

    // Zweites Fenster kann dieselbe direkte Session nicht parallel öffnen.
    const secondBegin = nextAccess(admitted.state, {
      type: 'attach-begin',
      attempt: 3,
      sessionId: id,
      owner: wid(20),
      environment: '/repo'
    })
    const secondLooked = nextAccess(secondBegin.state, { type: 'looked-up', attempt: 3, generation: 1 })
    const secondChecked = nextAccess(secondLooked.state, { type: 'checked', attempt: 3, generation: 1 })
    const secondAdmit = nextAccess(secondChecked.state, { type: 'attach-admit', attempt: 3, generation: 1, size: SIZE })
    expect(secondAdmit.effects).toContainEqual({ kind: 'refused', reason: 'elsewhere' })
  })

  it('reserviert eine fortgesetzte direkte Session und übergibt direct: true beim Anhängen', () => {
    const id = sid('gem-resume-1')
    const begun = nextAccess(noAccess, { type: 'resume-begin', resume: 1, sessionId: id, owner: wid(10) })
    expect(begun.effects).toContainEqual({ kind: 'resume-run', resume: 1, sessionId: id })

    const done = nextAccess(begun.state, {
      type: 'resume-done',
      resume: 1,
      sessionId: id,
      keep: true,
      direct: true
    })

    const attach = nextAccess(done.state, {
      type: 'attach-begin',
      attempt: 1,
      sessionId: id,
      owner: wid(10),
      environment: '/repo'
    })
    expect(attach.effects).toContainEqual({ kind: 'look-up', attempt: 1, generation: 1, direct: true })
  })
})

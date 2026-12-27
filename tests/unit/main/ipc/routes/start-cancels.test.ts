import { describe, expect, it } from 'vitest'
import { startCancels } from '@src/main/ipc/routes/start-cancels'
import { fakePage } from '@tests/fakes/connection'

describe('Laufende Starts abbrechen (worktree-management/19)', () => {
  const one = fakePage(1)
  const two = fakePage(2)

  it('bricht nur den Start mit dieser `requestId` in diesem Fenster ab', () => {
    const cancels = startCancels()
    const mine = cancels.begin(one, 7)
    const otherRequest = cancels.begin(one, 8)
    const otherWindow = cancels.begin(two, 7)
    // Dasselbe Fenster, als anderes Objekt.
    cancels.cancel(fakePage(1), 7)
    expect(mine.signal.aborted).toBe(true)
    expect(otherRequest.signal.aborted).toBe(false)
    expect(otherWindow.signal.aborted).toBe(false)
  })

  it('ein beendeter oder unbekannter Start: nichts', () => {
    const cancels = startCancels()
    const done = cancels.begin(one, 3)
    done.end()
    cancels.cancel(one, 3)
    expect(done.signal.aborted).toBe(false)
    expect(() => cancels.cancel(two, 99)).not.toThrow()
  })
})

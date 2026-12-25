// Der Wächter liest die Sessions mit offener Entscheidungsanmeldung (agent-driven-interactions/22, Q94): Ihr Lauf
// wartet auf die Entscheidung statt hängenzubleiben, ohne Ende; nach dem Fortsetzen läuft er weiter.
import { describe, expect, it } from 'vitest'
import { ENV, path, settled, ticket, world } from './watcher-world'

async function runningTicket() {
  const w = world()
  w.board.tickets = [ticket('01')]
  w.configure({ on: true })
  w.open()
  await settled()
  w.succeed('01')
  await settled()
  w.tick(60_000)
  w.refresh()
  await settled()
  return w
}

const lastRun = (w: ReturnType<typeof world>) => w.autopilot.stateOf(ENV).runs.at(-1)

describe('Wächter: Lauf wartet auf eine Entscheidung (Q94)', () => {
  it('zeigt die angehaltene Session als „wartet auf Entscheidung“, nicht hängengeblieben, ohne Ende', async () => {
    const w = await runningTicket()
    w.idle('01')
    w.deciding.push('s-01')
    await w.listed()
    await settled()
    expect(lastRun(w)).toMatchObject({ ticket: path('01'), result: 'deciding' })
    expect(lastRun(w)?.end).toBeUndefined()
    expect(w.published.at(-1)!.stuck).toEqual([])
  })

  it('läuft nach dem Fortsetzen weiter', async () => {
    const w = await runningTicket()
    w.idle('01')
    w.deciding.push('s-01')
    await w.listed()
    await settled()
    w.deciding.length = 0
    w.sessions[0]!.status = 'running'
    await w.listed()
    await settled()
    expect(lastRun(w)).toMatchObject({ result: 'running' })
    expect(lastRun(w)?.end).toBeUndefined()
  })

  it('ohne Anmeldung bleibt die freie Session hängengeblieben wie bisher', async () => {
    const w = await runningTicket()
    w.idle('01')
    await w.listed()
    await settled()
    expect(lastRun(w)).toMatchObject({ result: 'stuck' })
    expect(w.published.at(-1)!.stuck).toEqual([{ ticket: path('01'), worktree: '/wt/f-01' }])
  })

  it('endet die Anmeldung ohne Fortsetzen (abgelehnt, unklar), braucht der Lauf dich statt weiter zu warten (I9)', async () => {
    const w = await runningTicket()
    w.idle('01')
    w.deciding.push('s-01')
    await w.listed()
    await settled()
    expect(lastRun(w)).toMatchObject({ result: 'deciding' })
    w.deciding.length = 0
    await w.listed()
    await settled()
    expect(lastRun(w)).toMatchObject({ result: 'needs-you' })
    expect(lastRun(w)?.end).toBeUndefined()
  })

  it('nennt den Grund, wenn die freigegebene Entscheidung nicht hinausging, auch hängengeblieben, bis die Session arbeitet', async () => {
    const w = await runningTicket()
    const look = async () => {
      await w.listed()
      await settled()
      return lastRun(w)
    }
    w.idle('01')
    w.deciding.push('s-01')
    await look()
    w.deciding.length = 0
    w.unsent.push({ id: 'release-1', sessionId: 's-01', failure: 'flag-unknown' })
    expect(await look()).toMatchObject({ result: 'needs-you', failure: 'flag-unknown' })
    w.refresh()
    expect(await look()).toMatchObject({ result: 'stuck', failure: 'flag-unknown' })
  })
})

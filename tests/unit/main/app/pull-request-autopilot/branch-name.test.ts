/** Der Branchname eines Pull Requests im Auftrag (workflows/74): Ihn wählt, wer den Branch anlegt. */
import { describe, expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { branchName } from '@src/shared/git/checkout-ids'
import { pull } from '@tests/fakes/watched-pulls'
import { chain, dev, only } from './chain-harness'

const named = (name: string) => pull(2, { branch: v.parse(branchName, name), labels: dev })
const listening = () => chain({ definitions: only('implement'), pulls: [pull(2)] })

/** Ein Lauf, der am Branchnamen angehalten hat, und der Eingriff eines Menschen in ihn. */
async function holding() {
  const { app, page, read, run, runs, start, cancel } = await listening()
  await read(named('a;id'))
  await vi.waitFor(() => expect(run('implement')?.checkpoints.at(-1)?.blockedBy).toBe('branch-name'))
  const held = run('implement')?.runId
  if (!held) throw new Error('Lauf fehlt')
  return {
    held,
    start,
    cancel,
    last: (id: string) =>
      runs()
        .find(({ runId }) => runId === id)
        ?.checkpoints.at(-1),
    async control(input: Parameters<typeof app.monitor.control>[0]) {
      const result = await app.monitor.control(input, page)
      if ('reason' in result) throw new Error(result.reason)
      return result.runId
    }
  }
}

describe('Der Branchname im Auftrag', () => {
  it.each(['a$(id)', 'a`id`', 'a;id', 'a|id', 'a&id', '(a)', 'a>b', 'a<b', "a'b", 'a"b', 'a%PATH%', '{a,b}', 'a’b'])(
    'sendet nichts mit %s und nennt den Grund',
    async (name) => {
      const { read, tick, run, start } = await listening()
      await read(named(name))
      await vi.waitFor(() =>
        expect(run('implement')?.checkpoints.at(-1)).toMatchObject({
          blockedBy: 'branch-name',
          state: { status: 'blocked' }
        })
      )
      await tick()
      expect(start).not.toHaveBeenCalled()
    }
  )

  it.each(['feature/überblick-ß_1.2', 'fix/#12+a@b', 'dependabot/npm_and_yarn/@types/node-22.1.0'])(
    'sendet den Auftrag mit %s',
    async (name) => {
      const { read, sent, start } = await listening()
      await read(named(name))
      await sent('implement', 1)
      expect(JSON.stringify(start.mock.calls[0])).toContain(name)
    }
  )

  it('sendet ihn auch nicht, wenn ein Mensch den Lauf neu startet', async () => {
    const { control, held, last, cancel, start } = await holding()
    // Neu starten geht erst nach dem Abbrechen.
    await cancel()
    const again = await control({ kind: 'restart', runId: held, sequence: last(held)?.sequence ?? 0 })
    await vi.waitFor(() => expect(last(again)).toMatchObject({ kind: 'blocked', blockedBy: 'branch-name' }))
    expect(start).not.toHaveBeenCalled()
  })

  it('sendet ihn auch nicht, wenn ein Mensch den Lauf abzweigt und den Schritt wiederholt', async () => {
    const { control, held, last, start } = await holding()
    const copy = await control({ kind: 'fork', runId: held, sequence: last(held)?.sequence ?? 0 })
    // Die Abzweigung übernimmt den abgewiesenen Schritt.
    const failed = last(copy)?.state.pending.find(({ status }) => status === 'failed')
    if (!failed) throw new Error('Abgewiesener Schritt fehlt')
    const sequence = last(copy)?.sequence ?? 0
    await control({ kind: 'retry', runId: copy, sequence, invocationId: failed.invocationId })
    await vi.waitFor(() => expect(last(copy)).toMatchObject({ kind: 'blocked', blockedBy: 'branch-name' }))
    expect(last(copy)?.sequence).toBeGreaterThan(sequence)
    expect(start).not.toHaveBeenCalled()
  })

  it('prüft nach dem Merge auch den Zielbranch, den „Retro“ bekommt', async () => {
    const { read, run, start } = await chain({ definitions: only('retro'), pulls: [pull(2)] })
    await read(pull(2, { open: false, merged: true, base: v.parse(branchName, 'a;id') }))
    await vi.waitFor(() => expect(run('retro')?.checkpoints.at(-1)?.blockedBy).toBe('branch-name'))
    expect(start).not.toHaveBeenCalled()
  })

  it('hält andere Pull Requests nicht auf', async () => {
    const { read, sent, start } = await listening()
    await read(named('a;id'), pull(3, { labels: dev }))
    await sent('implement', 1)
    expect(JSON.stringify(start.mock.calls[0])).not.toContain('a;id')
  })
})

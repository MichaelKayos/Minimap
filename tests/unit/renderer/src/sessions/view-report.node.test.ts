import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { gitDiffBase, statusCounts, throttledSender, worktreeDiffBase } from '@src/renderer/src/sessions/view-report'

describe('throttledSender', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('sendet den ersten Stand sofort und danach höchstens alle 250 ms den letzten', () => {
    const sent: number[] = []
    const sender = throttledSender<number>((value) => sent.push(value))
    sender.push(1)
    sender.push(2)
    sender.push(3)
    expect(sent).toEqual([1])
    vi.advanceTimersByTime(249)
    expect(sent).toEqual([1])
    vi.advanceTimersByTime(1)
    expect(sent).toEqual([1, 3])
    vi.advanceTimersByTime(1000)
    sender.push(4)
    expect(sent).toEqual([1, 3, 4])
  })

  it('sendet denselben Stand nicht noch einmal, außer erzwungen', () => {
    const sent: object[] = []
    const sender = throttledSender<object>((value) => sent.push(value))
    sender.push({ a: 1 })
    vi.advanceTimersByTime(300)
    sender.push({ a: 1 })
    expect(sent).toHaveLength(1)
    vi.advanceTimersByTime(300)
    sender.push({ a: 1 }, true)
    expect(sent).toHaveLength(2)
  })

  it('sendet nach `stop` nichts mehr', () => {
    const sent: number[] = []
    const sender = throttledSender<number>((value) => sent.push(value))
    sender.push(1)
    sender.push(2)
    sender.stop()
    vi.advanceTimersByTime(1000)
    expect(sent).toEqual([1])
  })
})

describe('statusCounts', () => {
  it('zählt je Status, ohne Status als unknown', () => {
    expect(statusCounts([{ status: 'running' }, { status: 'running' }, { status: 'needs-you' }, {}])).toEqual({
      running: 2,
      'needs-you': 1,
      unknown: 1
    })
  })
})

describe('Vergleich eines Diffs', () => {
  it('nennt Index, Arbeitsordner, Commit, Stash und Branch', () => {
    expect(gitDiffBase({ kind: 'staged' })).toBe('index')
    expect(gitDiffBase({ kind: 'untracked' })).toBe('worktree')
    expect(gitDiffBase({ kind: 'stash' })).toBe('stash')
    expect(worktreeDiffBase({ comparison: { kind: 'branch' } })).toBe('branch')
    expect(worktreeDiffBase({ comparison: { kind: 'uncommitted' } })).toBe('worktree')
    expect(worktreeDiffBase({ comparison: { kind: 'commit', hash: 'abc' } })).toBe('commit')
  })
})

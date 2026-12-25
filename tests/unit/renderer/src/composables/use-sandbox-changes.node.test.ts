import { describe, expect, it, vi } from 'vitest'
import { useSandboxChanges } from '@src/renderer/src/composables/use-sandbox-changes'
import type { RecentEnvironment } from '@src/shared/environment'
import type { SandboxChangesReply } from '@src/shared/sandbox/changes'

const counts = (total: number) => ({ commits: 0, stashes: 0, files: total, drafts: 0, worktrees: 0, total })
const folder = (path: string, extra: Partial<RecentEnvironment> = { sandbox: true }): RecentEnvironment => ({
  name: path,
  path,
  openedAt: 1,
  ...extra
})

describe('useSandboxChanges (sandbox-projekt/03)', () => {
  it('fragt nur vorhandene Sandboxes, eine nach der anderen', async () => {
    const answers: ((reply: SandboxChangesReply) => void)[] = []
    const fetch = vi.fn((_path: string) => new Promise<SandboxChangesReply>((resolve) => answers.push(resolve)))
    const { changes, load } = useSandboxChanges(fetch)
    const loading = load([
      folder('/a'),
      folder('/x', {}),
      folder('/weg', { sandbox: true, missing: true }),
      folder('/b')
    ])
    expect(fetch.mock.calls).toEqual([['/a']])
    answers[0]!(counts(2))
    await vi.waitFor(() => expect(fetch.mock.calls).toEqual([['/a'], ['/b']]))
    expect(changes.value).toEqual({ '/a': counts(2) })
    answers[1]!(counts(0))
    await loading
    expect(changes.value).toEqual({ '/a': counts(2), '/b': counts(0) })
  })

  it('macht aus einer gescheiterten Anfrage „unbekannt“ statt einer alten Zahl', async () => {
    const fetch = vi.fn(async (): Promise<SandboxChangesReply> => counts(0))
    const { changes, load } = useSandboxChanges(fetch)
    await load([folder('/a')])
    fetch.mockRejectedValueOnce(new Error('weg'))
    await load([folder('/a')])
    expect(changes.value).toEqual({ '/a': { reason: 'unknown' } })
  })

  it('lässt eine überholte Antwort fallen', async () => {
    let late!: (reply: SandboxChangesReply) => void
    const fetch = vi
      .fn<(path: string) => Promise<SandboxChangesReply>>()
      .mockReturnValueOnce(new Promise((resolve) => (late = resolve)))
      .mockResolvedValueOnce(counts(3))
    const { changes, load } = useSandboxChanges(fetch)
    const first = load([folder('/a')])
    await load([folder('/a')])
    late(counts(0))
    await first
    expect(changes.value).toEqual({ '/a': counts(3) })
  })
})

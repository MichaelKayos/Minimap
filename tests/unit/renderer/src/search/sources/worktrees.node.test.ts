import { describe, expect, it, vi } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import type { SearchHit } from '@src/renderer/src/search/app-search'
import { worktreeSource, type WorktreeSearchData } from '@src/renderer/src/search/sources/worktrees'

const de = messagesFor('de')
const signal = new AbortController().signal

function source(fields: Partial<WorktreeSearchData> = {}) {
  const open = vi.fn()
  const data: WorktreeSearchData = {
    messages: de,
    git: true,
    mainBranch: 'main',
    worktrees: [
      { path: 'C:/wt/pol-app-rahmen', branch: 'pol/app-rahmen', state: { kind: 'merged' } },
      { path: 'C:/wt/suche-03', branch: 'feature/suche-03', state: { kind: 'clean' } }
    ],
    ...fields
  }
  return { open, worktrees: worktreeSource({ read: () => data, open }) }
}

describe('Quelle „Worktrees“ (suche/03)', () => {
  it('der Hauptordner und die Worktrees mit Namen und Branch; zusammengeführte hinten', () => {
    const hits = source().worktrees.search('', signal) as SearchHit[]
    expect(hits.map(({ parts }) => parts[0]!.text)).toEqual(['Hauptordner', 'suche-03', 'pol-app-rahmen'])
    expect(hits.map(({ context }) => context)).toEqual(['main', 'feature/suche-03', 'pol/app-rahmen'])
    expect(hits[2]).toMatchObject({ faded: true, status: { word: 'zusammengeführt' } })
  })

  it('ohne Git nichts', () => {
    expect(source({ git: false }).worktrees.search('', signal)).toEqual([])
  })

  it('öffnet wie ein Klick im Reiter: den Worktree über den Pfad, den Hauptordner mit null', () => {
    const { worktrees, open } = source()
    const [main, wt] = worktrees.search('', signal) as SearchHit[]
    worktrees.open(main!, 'here')
    worktrees.open(wt!, 'here')
    expect(open.mock.calls).toEqual([[null], ['C:/wt/suche-03']])
  })
})

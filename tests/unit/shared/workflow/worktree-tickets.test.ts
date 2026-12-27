import { describe, expect, it } from 'vitest'
import { entryPath } from '@src/shared/brands'
import table from '@fixtures/workflow-worktrees/sources.json'
import type { WorktreeOwner, WorktreeView } from '@src/shared/git/worktrees'
import { ticketLocation } from '@src/shared/workflow/markdown'
import type { WorkflowSnapshot } from '@src/shared/workflow/model'
import {
  boardWorktrees,
  chooseCopies,
  mergeWorktreeSnapshots,
  ticketSource,
  type BoardWorktree
} from '@src/shared/workflow/worktree-tickets'
import { ticket } from '../../builders'

/** Ein Ticket nur mit dem, was die Auswahl braucht, woher es stammt und seinem Text. */
const keyOf = (path: string, from: string | null, markdown = 'Hauptordner') => {
  const location = ticketLocation(path)!
  return { path: entryPath(path), feature: location.feature, number: location.number, from, markdown }
}

interface CaseWorktree {
  path: string
  owner: unknown
  tickets: string[]
  changed?: string[]
  committed?: string[]
  differs?: string[]
}

const worktreeOf = ({ path, owner, changed, committed }: CaseWorktree): BoardWorktree => ({
  path,
  owner: owner as WorktreeOwner,
  changed: changed ?? [],
  committed: committed ?? []
})

describe('Aktive Worktrees für das Board (fixtures/workflow-worktrees/sources.json)', () => {
  it.each(table.active)('$name', ({ views, expected }) => {
    expect(boardWorktrees(views as WorktreeView[]).map(({ path }) => path)).toEqual(expected)
  })
})

describe('Welche Fassung das Board zeigt (fixtures/workflow-worktrees/sources.json)', () => {
  it.each(table.sources)('$name', (entry) => {
    const chosen = chooseCopies(
      entry.main.map((path) => keyOf(path, null)),
      (entry.worktrees as CaseWorktree[]).map((held) => ({
        worktree: worktreeOf(held),
        tickets: held.tickets.map((ticketPath) =>
          keyOf(ticketPath, held.path, held.differs?.includes(ticketPath) ? held.path : 'Hauptordner')
        )
      }))
    )
    expect(chosen.map(({ path, from }) => ({ path, worktree: from }))).toEqual(entry.expected)
  })
})

describe('Wohin die App ein Ticket schreibt (fixtures/workflow-worktrees/sources.json)', () => {
  it.each(table.sources)('$name', (entry) => {
    for (const { path, worktree } of entry.expected) {
      const inMain = (entry.main as string[]).includes(path)
      const holders = (entry.worktrees as CaseWorktree[])
        .filter(({ tickets }) => tickets.includes(path))
        .map((held) => ({
          worktree: worktreeOf(held),
          differs: !inMain || (held.differs?.includes(path) ?? false)
        }))
      expect(ticketSource({ path: entryPath(path), ...ticketLocation(path)! }, inMain, holders) ?? null).toBe(worktree)
    }
  })
})

describe('Stand des Boards mit Worktrees', () => {
  const main: WorkflowSnapshot = {
    root: '.scratch',
    features: [
      {
        id: 'board',
        path: entryPath('.scratch/board'),
        title: 'Board',
        description: '',
        hasSpec: true,
        hasMap: false,
        hasIssues: true,
        sunset: false,
        sunsetReason: '',
        epic: '',
        sessions: [],
        specHash: 'a',
        autopilot: false,
        fastlane: false
      }
    ],
    tickets: [ticket({ path: '.scratch/board/issues/12-karte.md', feature: 'board', number: '12', title: 'Haupt' })],
    unreadable: ['.scratch/board/issues/09-kaputt.md']
  }
  const worktree: BoardWorktree = {
    path: '/repos/app.worktrees/board-12',
    owner: { kind: 'ticket', feature: 'board', number: '12' },
    changed: [],
    committed: []
  }
  const copy: WorkflowSnapshot = {
    ...main,
    features: [...main.features, { ...main.features[0]!, id: 'neu', path: entryPath('.scratch/neu'), title: 'Neu' }],
    tickets: [
      ticket({
        path: '.scratch/board/issues/12-karte.md',
        feature: 'board',
        number: '12',
        title: 'Im Worktree',
        worktree: worktree.path
      }),
      ticket({ path: '.scratch/neu/issues/01-erstes.md', feature: 'neu', number: '01', worktree: worktree.path })
    ],
    unreadable: []
  }

  it('ohne Worktrees bleibt der Stand des Hauptordners derselbe', () => {
    expect(mergeWorktreeSnapshots(main, [])).toBe(main)
  })

  it('nimmt die Fassung aus dem Worktree, dazu neue Tickets und Features; Unlesbares nur aus dem Hauptordner', () => {
    const merged = mergeWorktreeSnapshots(main, [{ worktree, snapshot: copy }])
    expect(merged.tickets.map(({ title, worktree: from }) => [title, from])).toEqual([
      ['Im Worktree', worktree.path],
      ['Ticket', worktree.path]
    ])
    // Dasselbe Objekt wie gelesen: Der Vergleich der Stände spart sich so den Text (workflow-board/54).
    expect(merged.tickets[0]).toBe(copy.tickets[0])
    expect(merged.features.map(({ id }) => id)).toEqual(['board', 'neu'])
    expect(merged.unreadable).toEqual(main.unreadable)
    expect(merged.root).toBe('.scratch')
  })

  it('nennt die Tickets aus einem Worktree, die im Hauptordner erledigt sind, für Blocked by (always-on-agents Q50)', () => {
    const [shown] = main.tickets
    const closed = { ...main, tickets: [{ ...shown!, status: 'resolved' }] }
    expect(mergeWorktreeSnapshots(closed, [{ worktree, snapshot: copy }]).doneInMain).toEqual([shown!.path])
    // Offen im Hauptordner oder dort gar nicht vorhanden: nicht erledigt, was der Worktree auch sagt.
    const resolvedInWorktree = { ...copy, tickets: copy.tickets.map((one) => ({ ...one, status: 'resolved' })) }
    expect(mergeWorktreeSnapshots(main, [{ worktree, snapshot: resolvedInWorktree }]).doneInMain).toEqual([])
  })
})

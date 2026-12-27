import { describe, expect, it } from 'vitest'
import type { SessionId } from '@src/shared/brands'
import type { PaneId } from '@src/shared/pane'
import { single, split, type Content } from '@src/renderer/src/frame/layout'
import type { View } from '@src/renderer/src/frame/view-history'
import { pageFromStored, pageKey, pageToStored, type Page, type PageNames } from '@src/renderer/src/whiteboard/page'

const [left, right] = ['1', '2'] as unknown as [PaneId, PaneId]
const AT = 'C:/p/Nordlicht'
/** Wie die App: Worktrees im Ordner heißen relativ zu ihm. */
const names: PageNames = {
  session: (id) => id,
  worktree: (path) => (path.startsWith(`${AT}/`) ? path.slice(AT.length + 1) : undefined)
}
const readme: Content = { kind: 'file', path: 'README.md' }
const plan: Content = { kind: 'file', path: 'plan.md' }
const open = (layout: ReturnType<typeof single>): View => ({ kind: 'open', layout })

describe('Whiteboard: zu welcher Seite es gehört', () => {
  it('ein gespeicherter Workspace zählt nach seiner ID, nicht nach seinem Inhalt', () => {
    expect(pageKey({ view: open(single(left, readme)), workspaceId: 'w1' })).toBe(
      pageKey({ view: open(single(left, plan)), workspaceId: 'w1' })
    )
    expect(pageKey({ view: open(single(left, readme)), workspaceId: 'w1' })).not.toBe(
      pageKey({ view: open(single(left, readme)), workspaceId: 'w2' })
    )
  })

  it('eine Anordnung zählt nach ihren Inhalten, nicht nach Teilung und aktivem Feld', () => {
    const beside = split(single(left, readme), left, 'right', right, plan)
    const below = split(single(left, readme), left, 'bottom', right, plan)
    expect(pageKey({ view: open(beside) })).toBe(pageKey({ view: open({ ...below, active: left }) }))
    expect(pageKey({ view: open(beside) })).not.toBe(pageKey({ view: open(single(left, readme)) }))
  })

  it('jede andere Ansicht hat ihren eigenen Schlüssel', () => {
    const views: View[] = [
      { kind: 'grid' },
      { kind: 'archive' },
      { kind: 'board', feature: 'a' },
      { kind: 'board', feature: 'b' }
    ]
    expect(new Set(views.map((view) => pageKey({ view }))).size).toBe(4)
  })

  it('eine Session zählt nach ihrer heutigen ID, gleich ob Terminal oder Leseansicht', () => {
    const [old, now] = ['alt', 'neu'] as unknown as [SessionId, SessionId]
    const session = (id: SessionId, reading?: true): Page => ({
      view: open(single(left, { kind: 'session', id, ...(reading && { reading }) } as Content))
    })
    const today = { session: (id: SessionId) => (id === old ? now : id), worktree: () => undefined }
    expect(pageKey(session(old), today)).toBe(pageKey(session(now, true), today))
    expect(pageKey(session(old))).not.toBe(pageKey(session(now)))
  })

  it('was die Datei nennt, führt nach dem Neustart zum selben Schlüssel', () => {
    const pages: Page[] = [
      { view: { kind: 'grid' } },
      { view: { kind: 'archive' } },
      { view: { kind: 'board', feature: 'a', epic: 'e' } },
      { view: open(split(single(left, readme), left, 'right', right, plan)) },
      { view: { kind: 'grid' }, workspaceId: '7f0c5a3e-1a2b-4c3d-8e4f-5a6b7c8d9e0f' }
    ]
    for (const page of pages) {
      const stored = JSON.parse(JSON.stringify(pageToStored(page))) as NonNullable<ReturnType<typeof pageToStored>>
      expect(pageKey(pageFromStored(stored)!)).toBe(pageKey(page))
    }
  })

  it('ein Terminal nennt die Datei nicht: Seine Nummer vergibt die nächste App neu', () => {
    expect(
      pageToStored({ view: open(single(left, { kind: 'shell', id: 's1' } as unknown as Content)) })
    ).toBeUndefined()
  })

  it('Diffs, Kopien aus Worktrees und Läufe findet die Datei wieder, mit Pfaden nur relativ zur Umgebung', () => {
    const worktree = `${AT}/.claude/worktrees/a`
    const hash = 'a'.repeat(40)
    const contents: Content[] = [
      { kind: 'workflowRun', runId: 'lauf-1', title: 'Prüfen' },
      { kind: 'ticketCopy', path: '.scratch/a/issues/01.md', worktree },
      { kind: 'worktreeFile', path: 'src/a.ts', worktree, review: 'open' },
      { kind: 'worktreeDiff', target: { worktree, comparison: { kind: 'branch' }, path: 'src/a.ts' } },
      { kind: 'worktreeDiff', target: { worktree: null, comparison: { kind: 'uncommitted' }, path: 'src/a.ts' } },
      { kind: 'gitDiff', target: { kind: 'commit', hash, path: 'src/a.ts', from: null } },
      { kind: 'gitRemoteBranches' }
    ]
    const pages: Page[] = [
      ...contents.map((content): Page => ({ view: open(single(left, content)) })),
      { view: open(split(single(left, readme), left, 'right', right, contents[1]!)) },
      { view: { kind: 'worktree', path: worktree } }
    ]
    for (const page of pages) {
      const text = JSON.stringify(pageToStored(page, names))
      expect(text).toBeDefined()
      expect(text).not.toContain('Nordlicht')
      const stored = JSON.parse(text) as NonNullable<ReturnType<typeof pageToStored>>
      expect(pageKey(pageFromStored(stored)!, names)).toBe(pageKey(page, names))
    }
    expect(new Set(pages.map((page) => pageKey(page, names))).size).toBe(pages.length)
  })

  it('ein Worktree außerhalb der Umgebung kommt nicht in die Datei', () => {
    const outside = 'C:/anderswo/a'
    for (const view of [
      { kind: 'worktree', path: outside } as const,
      open(single(left, { kind: 'worktreeFile', path: 'a.ts', worktree: outside }))
    ])
      expect(pageToStored({ view }, names)).toBeUndefined()
  })

  it('ein Stash zählt nach seinem Commit, ein Lauf nach seiner ID', () => {
    const stash = (index: number): Page => ({
      view: open(
        single(left, { kind: 'gitDiff', target: { kind: 'stash', index, hash: 'b'.repeat(40), path: 'a', from: null } })
      )
    })
    const run = (title: string): Page => ({ view: open(single(left, { kind: 'workflowRun', runId: '1', title })) })
    expect(pageKey(stash(0))).toBe(pageKey(stash(3)))
    expect(pageKey(run('a'))).toBe(pageKey(run('b')))
  })
})

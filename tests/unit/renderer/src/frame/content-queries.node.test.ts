import { describe, expect, it } from 'vitest'
import {
  fileOf,
  gitDiffOf,
  gitRemoteBranchesOf,
  leavingOf,
  leftContents,
  readingOf,
  shellOf,
  terminalOf,
  ticketCopyOf,
  worktreeDiffOf,
  worktreeFileOf
} from '@src/renderer/src/frame/content-queries'
import { single, type Content } from '@src/renderer/src/frame/layout'
import { paneIdOf } from '@src/shared/pane'
import { sid } from '@tests/fakes/session-id'

// Abfragen an den Inhalt eines Feldes (oberflaechen-architektur/04): Jede antwortet nur auf ihre Art.
const terminal: Content = { kind: 'session', id: sid('a'), reading: false }
const reading: Content = { kind: 'session', id: sid('a'), reading: true }
const file: Content = { kind: 'file', path: 'x.md' }
const shell: Content = { kind: 'shell', shell: 's1' }
const copy: Content = { kind: 'ticketCopy', path: 'x.md', worktree: '/wt' }
const code: Content = { kind: 'worktreeFile', path: 'x.md', worktree: '/wt' }
const gitDiff: Content = { kind: 'gitDiff', target: { kind: 'staged', path: 'x.md', from: null } }
const worktreeDiff: Content = {
  kind: 'worktreeDiff',
  target: { worktree: '/wt', comparison: { kind: 'uncommitted' }, path: 'x.md' }
}
const remote: Content = { kind: 'gitRemoteBranches' }
const all = [terminal, reading, file, shell, copy, code, gitDiff, worktreeDiff, remote, undefined]

const queries: [string, (content: Content | undefined) => unknown, Content, unknown][] = [
  ['terminalOf', terminalOf, terminal, sid('a')],
  ['readingOf', readingOf, reading, sid('a')],
  ['shellOf', shellOf, shell, 's1'],
  ['ticketCopyOf', ticketCopyOf, copy, copy],
  ['worktreeFileOf', worktreeFileOf, code, code],
  ['gitDiffOf', gitDiffOf, gitDiff, gitDiff],
  ['worktreeDiffOf', worktreeDiffOf, worktreeDiff, worktreeDiff],
  ['gitRemoteBranchesOf', gitRemoteBranchesOf, remote, true],
  ['fileOf', fileOf, file, 'x.md']
]

describe('Abfragen an den Inhalt eines Feldes', () => {
  it.each(queries)('%s antwortet nur auf ihre Art, sonst leer', (_name, query, own, answer) => {
    expect(query(own)).toEqual(answer)
    expect(all.filter((content) => query(content))).toEqual([own])
  })
})

describe('was ein Schritt gehen lässt', () => {
  it('von der Session im Terminal zur Leseansicht geht kein Feld, aber das Terminal verlässt die Anordnung', () => {
    const before = [single(paneIdOf(1), terminal)]
    const after = [single(paneIdOf(2), reading)]
    expect(leavingOf(before, after)).toEqual([])
    expect(leftContents(before, after)).toEqual([terminal])
  })

  it('ein leeres Feld geht immer und lässt keinen Inhalt zurück', () => {
    const empty = [single(paneIdOf(1))]
    expect(leavingOf(empty, empty)).toEqual([paneIdOf(1)])
    expect(leftContents(empty, [])).toEqual([])
  })
})

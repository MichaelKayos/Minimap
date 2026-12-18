import { it, expect } from 'vitest'
import { isReviewArtifact, withoutReviewArtifacts } from '@src/shared/git/review-artifacts'
import type { UncommittedFile } from '@src/shared/git/worktree-details'

const ticket = '.scratch/verified-delivery/issues/03-abnahme.md'
const open = (path: string, change: UncommittedFile['change'] = 'modified', from: string | null = null) =>
  ({ path, from, change, staging: 'unstaged' }) as const

it('erkennt Ticket-Markdown, Belege, Runbooks und ihre neuen Ordner in der Ticketablage', () => {
  for (const path of [
    ticket,
    '.scratch/anderer-bereich/issues/12-review-bug.md',
    '.scratch/verified-delivery/issues/assets/03-proof-0f8fad5b-d9cb-469f-a165-70867728950e-1.png',
    '.scratch/verified-delivery/issues/assets/bild.webp',
    '.scratch/verified-delivery/issues/assets/',
    '.scratch/verified-delivery/issues/runbooks/03.json',
    '.scratch/verified-delivery/issues/runbooks/'
  ])
    expect(isReviewArtifact(open(path, 'untracked'), ticket), path).toBe(true)
})

it('lässt Code, fremde Ablagen, tiefere Ordner und ganze neue Bereichsordner nie durch', () => {
  for (const path of [
    'src/main/index.ts',
    'package.json',
    '.scratch/verified-delivery/spec.md',
    '.scratch/verified-delivery/issues/',
    '.scratch/verified-delivery/',
    '.scratch/verified-delivery/issues/notizen.md',
    '.scratch/verified-delivery/issues/assets/tief/skript.ts',
    '.scratch/verified-delivery/issues/runbooks/skript.ts',
    '.scratch/verified-delivery/issues/runbooks/03.json/',
    '.scratch/verified-delivery/issues/sonst/03.json',
    '.scratch/../src/issues/01-x.md',
    'docs/verified-delivery/issues/01-x.md',
    'src/.scratch/a/issues/01-x.md',
    '.scratch/a/b/issues/01-x.md'
  ])
    expect(isReviewArtifact(open(path, 'untracked'), ticket), path).toBe(false)
})

it('sperrt Konflikte, Löschungen und Umbenennungen aus Codepfaden weiterhin', () => {
  expect(isReviewArtifact(open(ticket, 'conflict'), ticket)).toBe(false)
  expect(isReviewArtifact(open(ticket, 'deleted'), ticket)).toBe(false)
  expect(isReviewArtifact(open(ticket, 'renamed', 'src/main/index.ts'), ticket)).toBe(false)
  expect(isReviewArtifact(open(ticket, 'renamed', '.scratch/verified-delivery/issues/04-alt.md'), ticket)).toBe(true)
})

it('folgt der Ablage aus dem Ticketpfad statt einer festen „.scratch“', () => {
  const custom = 'docs/tickets/alpha/issues/01-a.md'
  expect(isReviewArtifact(open('docs/tickets/beta/issues/assets/x.png', 'added'), custom)).toBe(true)
  expect(isReviewArtifact(open('.scratch/alpha/issues/01-a.md'), custom)).toBe(false)
  expect(isReviewArtifact(open(ticket), 'kein-ticket.md')).toBe(false)
})

it('entfernt nur die Prüfartefakte und lässt unlesbare Listen unlesbar', () => {
  const code = open('src/a.ts')
  const details = { head: 'abc', uncommitted: [open(ticket), code] }
  expect(withoutReviewArtifacts(details, ticket).uncommitted).toEqual([code])
  expect(withoutReviewArtifacts({ uncommitted: null }, ticket).uncommitted).toBeNull()
})

import { expect, it } from 'vitest'
import { ticketKey } from '@src/shared/workflow/ticket-claim'

/** Ein Schlüssel je Ticket für jeden Anspruch (workflows/28): dieselbe Datei, verschieden geschrieben. */
it.each([
  ['posix', '/repo', '.scratch/f/issues/01-t.md', '/repo', './.scratch\\f\\issues\\01-t.md', true],
  ['posix', '/repo', '.scratch/f/issues/01-t.md', '/Repo', '.scratch/f/issues/01-t.md', false],
  ['posix', '/repo', '.scratch/f/issues/01-t.md', '/repo', '.scratch/f/issues/02-t.md', false],
  ['darwin', '/Repo', '.scratch/f/issues/01-t.md', '/repo', '.scratch/F/issues/01-t.md', true],
  ['win32', 'C:\\Repo', '.scratch/f/issues/01-t.md', 'c:/repo', '.scratch\\f\\issues\\01-t.md', true],
  ['posix', '/re\u0301po', '.scratch/f/issues/01-t.md', '/r\u00e9po', '.scratch/f/issues/01-t.md', true]
] as const)('%s: %s %s und %s %s', (platform, root, ticket, otherRoot, other, same) => {
  expect(ticketKey(root, ticket, platform) === ticketKey(otherRoot, other, platform)).toBe(same)
})

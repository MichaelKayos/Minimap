import { jsonReviews } from '@src/main/adapters/app-data/review-profile'
import { readdir } from 'node:fs/promises'
import { it, expect } from 'vitest'
import { memoryAppData } from '@tests/fakes/app-data'
import { reportReviewBug } from '@src/main/workflow/review-bug'
import { createPointEvidence } from '@src/main/workflow/point-evidence'
import { runbookFor } from '@src/main/workflow/runbook'
import { isReviewArtifact } from '@src/shared/git/review-artifacts'
import { useWorkflowEnvironment, environment, put, write, ticketAt, ticketText } from './workflow.testutil'
useWorkflowEnvironment()
const path = '.scratch/a/issues/01-a.md'
const scope = { path, pointId: 'criterion:2', revision: 'abc:1', anchorKey: '#3 · Farbe' }

async function allFiles(folder = '.scratch'): Promise<string[]> {
  const entries = await readdir(environment + '/' + folder, { withFileTypes: true })
  const nested = await Promise.all(
    entries.map((entry) => (entry.isDirectory() ? allFiles(folder + '/' + entry.name) : [folder + '/' + entry.name]))
  )
  return nested.flat()
}

it('erkennt Ticket, Belege, Review-Bug und Runbook, die Prüfen in den Worktree schreibt, als Minimaps Prüfartefakte', async () => {
  await put(path, ticketText('ready-for-agent'))
  const board = write()
  const { appData } = memoryAppData()
  const evidence = createPointEvidence(jsonReviews(appData), board.files, board.state, environment, '.scratch')
  await evidence.change({
    ...scope,
    target: 'point',
    change: { kind: 'add', name: 'log.txt', data: new Uint8Array([42]) }
  })
  const ticket = await ticketAt(path)
  const bug = await reportReviewBug(board, jsonReviews(appData), {
    ...scope,
    hash: ticket.hash,
    requestId: crypto.randomUUID(),
    title: 'Kontrast',
    actual: 'Zu hell',
    expected: 'Lesbar',
    steps: 'Öffnen',
    pointTitle: 'Kriterium 3'
  })
  expect(bug).toHaveProperty('path')
  const book = await runbookFor(board.files, board.state, environment, '.scratch', path)
  const first = await book.read()
  if ('reason' in first) throw Error(first.reason)
  const step = { id: crypto.randomUUID(), type: 'manual' as const, name: 'Abgleichen', reference: '' }
  const saved = await book.save(first.version, [{ ...step, environment: '', command: '', details: '', status: 'done' }])
  expect(saved).toHaveProperty('steps')
  const written = await allFiles()
  expect(written.some((file) => file.includes('/assets/'))).toBe(true)
  expect(written.some((file) => file.includes('/runbooks/'))).toBe(true)
  expect(written.length).toBeGreaterThanOrEqual(4)
  for (const file of written)
    expect(isReviewArtifact({ path: file, from: null, change: 'untracked' }, path), file).toBe(true)
}, 20000)

import { jsonReviews } from '@src/main/adapters/app-data/review-profile'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { it, expect } from 'vitest'
import { memoryAppData } from '@tests/fakes/app-data'
import { reportReviewBug } from '@src/main/workflow/review-bug'
import { createPointEvidence } from '@src/main/workflow/point-evidence'
import { createWorkflowReader } from '@src/main/workflow/read'
import { reviewBugs, bugSelected } from '@src/shared/workflow/review-bug'
import { useWorkflowEnvironment, environment, put, write, ticketAt, ticketText } from './workflow.testutil'
useWorkflowEnvironment()
const path = '.scratch/a/issues/01-a.md'
const scope = { path, pointId: 'criterion:2', revision: 'abc:1', anchorKey: '#3 · Farbe' }
async function setup() {
  await put(path, ticketText('ready-for-agent'))
  const ticket = await ticketAt(path)
  const board = write()
  const { appData } = memoryAppData()
  const input = {
    ...scope,
    hash: ticket.hash,
    requestId: crypto.randomUUID(),
    title: 'Kontrast',
    actual: 'Zu hell',
    expected: 'Lesbar',
    steps: 'Öffnen',
    pointTitle: 'Kriterium 3'
  }
  return { board, appData, input }
}
it('hält die Herkunft über das erneute Einlesen und verwendet vorhandene Belege auch beim Doppelklick nur einmal', async () => {
  const { board, appData, input } = await setup()
  const evidence = createPointEvidence(jsonReviews(appData), board.files, board.state, environment, '.scratch')
  await evidence.change({
    ...scope,
    target: 'point',
    change: { kind: 'add', name: 'log.txt', data: new Uint8Array([42]) }
  })
  const report = () => reportReviewBug(board, jsonReviews(appData), input)
  const [first, second] = await Promise.all([report(), report()])
  expect(first).toEqual(second)
  expect(first).toHaveProperty('path')
  const snapshot = await createWorkflowReader()(board.files, environment, '.scratch')
  const bugs = reviewBugs(snapshot.tickets, path)
  expect(bugs).toHaveLength(1)
  const bug = bugs[0]!
  expect(bug.ticket).toMatchObject({ number: '02', status: 'needs-triage', type: 'bug', feature: 'a' })
  expect(bug.origin).toMatchObject(scope)
  const assets = await readdir(join(environment, '.scratch/a/issues/assets'))
  expect(assets).toHaveLength(1)
  expect(bug.ticket.markdown).toContain('(assets/' + assets[0] + ')')
  expect(bug.ticket.markdown).not.toContain(environment)
  expect(bug.ticket.markdown).toContain('Lesbar')
  expect(await readFile(join(environment, path), 'utf8')).toBe(ticketText('ready-for-agent'))
  const note = {
    kind: 'objection',
    id: crypto.randomUUID(),
    version: 1,
    revision: scope.revision,
    status: 'open',
    anchor: { kind: 'criterion', key: scope.anchorKey },
    text: 'Fehler'
  } as const
  expect(bugSelected(bug, [note])).toBe(true)
  expect(bugSelected(bug, [{ ...note, kind: 'note' }])).toBe(false)
})
it('legt nach einem Schreibkonflikt oder bei ungültigen Eingaben keinen Bug an', async () => {
  const { board, appData, input } = await setup()
  for (const field of ['title', 'actual'])
    expect(await reportReviewBug(board, jsonReviews(appData), { ...input, [field]: '   ' })).toHaveProperty('reason')
  await put(path, '# Neu')
  expect(await reportReviewBug(board, jsonReviews(appData), input)).toEqual({ reason: 'changed' })
  expect(await readdir(join(environment, '.scratch/a/issues'))).toEqual(['01-a.md'])
})

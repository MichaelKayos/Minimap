import { jsonReviews } from '@src/main/adapters/app-data/review-profile'
import { it, expect } from 'vitest'
import { memoryAppData } from '@tests/fakes/app-data'
import { createPointEvidence } from '@src/main/workflow/point-evidence'
import { confirmedHandoff } from '@src/main/workflow/handoff'
import { environment, put, write, useWorkflowEnvironment } from './workflow.testutil'
useWorkflowEnvironment()
it('prüft Text, Dateipfad, Ticket und Originalbytes vor der Übergabe', async () => {
  const board = write()
  const { appData } = memoryAppData()
  const path = '.scratch/a/issues/01-beleg.md'
  await put(path, '# 01: Test')
  const store = createPointEvidence(jsonReviews(appData), board.files, board.state, environment, '.scratch')
  const point = { path, pointId: 'criterion:0', revision: 'head', anchorKey: '#1', target: 'point' as const }
  await store.change({ ...point, change: { kind: 'text', text: 'Aktion' } })
  const reply = await store.change({
    ...point,
    change: { kind: 'add', name: 'test.png', data: Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10, 1) }
  })
  if ('reason' in reply) throw Error(reply.reason)
  const { files, ...proof } = reply.entries[0]!
  const scope = { bugs: [], assets: files, proofs: [proof] }
  expect(await confirmedHandoff(board, jsonReviews(appData), path, scope)).toBe(true)
  expect(
    await confirmedHandoff(board, jsonReviews(appData), path, { ...scope, proofs: [{ ...proof, text: 'Geändert' }] })
  ).toBe(false)
  expect(
    await confirmedHandoff(board, jsonReviews(appData), path, { ...scope, assets: [{ ...files[0]!, src: '../test' }] })
  ).toBe(false)
  expect(await confirmedHandoff(board, jsonReviews(appData), '.scratch/a/issues/02-neu.md', scope)).toBe(false)
  await put('.scratch/a/issues/' + files[0]!.src, 'Anderer Inhalt')
  expect(await confirmedHandoff(board, jsonReviews(appData), path, scope)).toBe(false)
})

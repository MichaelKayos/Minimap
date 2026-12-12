import { it, expect, vi } from 'vitest'
import { parse } from 'valibot'
import { absolutePath } from '@src/shared/brands'
import { nativeEvent } from '@src/shared/sessions/native-session'
import { createReview } from '@src/main/sessions/native-review'

const sessionId = '027b2e9a-bffc-4d8c-89e2-10665685212b'
function event(sequence: number, status: string, target = 'src/app.ts') {
  return parse(nativeEvent, {
    sessionId,
    runId: 'run',
    sequence,
    kind: 'tool',
    tool: {
      actionId: 'action',
      action: 'file',
      status,
      provenance: status === 'completed' ? 'provider' : 'proposal',
      target,
      diff: { text: '-old\n+new', coverage: 'unknown', base: null }
    }
  })
}
const cwd = absolutePath('C:/code')

it.each([
  ['missing', 'missing'],
  ['not-text', 'binary'],
  ['too-large', 'large'],
  ['outside', 'unavailable'],
  ['failed', 'unavailable'],
  ['not-a-file', 'unavailable']
] as const)('zeigt bei %s den Anbieterpatch ohne lokalen Vergleich als %s', async (reason, state) => {
  const review = createReview(cwd, { readText: async () => ({ reason }) })
  expect(await review.read(event(1, 'completed'))).toMatchObject({
    value: { state, patch: '-old\n+new', source: null, version: null, diff: null }
  })
})
function setup() {
  let text = 'user\nold'
  let version = 'one'
  const readText = vi.fn(async () => ({ text, version }))
  const review = createReview(cwd, { readText })
  return {
    review,
    readText,
    change: () => {
      text = 'user\nnew'
      version = 'two'
    }
  }
}

it('vergleicht mit dem Nutzerstand vor der Freigabe und bindet die Zeile an die Fassung', async () => {
  const { review, change } = setup()
  const proposal = event(2, 'running')
  review.note(proposal)
  await review.before('run', 'action')
  const snapshot = await review.read(proposal)
  if ('reason' in snapshot) throw Error(snapshot.reason)
  const source = {
    kind: 'review-line' as const,
    entry: snapshot.value.entry,
    sequence: 2,
    side: 'source' as const,
    version: 'one',
    line: 2,
    text: 'old'
  }
  expect(await review.valid(source)).toBe(true)
  change()
  expect(await review.valid(source)).toBe(false)
  const done = event(4, 'completed')
  review.note(done)
  const result = await review.read(done)
  if ('reason' in result) throw Error(result.reason)
  expect(await review.valid({ ...source, side: 'diff', sequence: 4, line: 3, text: '+new', version: 'two' })).toBe(true)
  expect(await review.valid({ ...source, side: 'diff', sequence: 4, line: 3, text: 'forged', version: 'two' })).toBe(
    false
  )
  expect(result.value).toMatchObject({ base: 'one', source: 'user\nnew', version: 'two', diff: ' user\n-old\n+new' })
})

it('behandelt die Ablehnung nur als Vorschlag und liest keinen fremden Pfad', async () => {
  const { review, readText } = setup()
  const response = await review.read(event(2, 'declined'))
  expect(response).toMatchObject({ value: { version: 'one', source: 'user\nold', diff: null, base: null } })
  readText.mockClear()
  expect(await review.read(event(3, 'completed', 'C:/outside/file'))).toEqual({ reason: 'invalid-input' })
  expect(await review.read(event(4, 'completed', '../file'))).toEqual({ reason: 'invalid-input' })
  expect(readText).not.toHaveBeenCalled()
})

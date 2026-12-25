import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { readClaims, type Claims } from '@src/main/agent-inbox/claim-ledger'
import type { InboxRoot } from '@src/main/agent-inbox/inbox-root'
import type { InboxJournal } from '@src/main/ports/inbox-journal'
import { absolutePath } from '@src/shared/brands'

const folder = absolutePath('/projekt')
const root: InboxRoot = { id: randomUUID(), root: folder, context: folder, checkout: null }
const source = {
  threadId: randomUUID(),
  messageId: randomUUID(),
  recipient: 'agent:codex',
  fingerprint: 'a'.repeat(64)
}

function ledger(lines: string[], at = root): Claims {
  const journal: InboxJournal = {
    lines: [...lines],
    async append(line) {
      lines.push(line)
      return { ok: true }
    },
    async close() {}
  }
  const claims = readClaims(journal, at)
  if ('reason' in claims) throw new Error(claims.reason)
  return claims
}

describe('Zustellung anbieten', () => {
  it('schreibt dieselbe Zustellung nur einmal, auch nach erneutem Lesen des Journals', async () => {
    const lines: string[] = []
    const first = await ledger(lines).offer(source)
    expect(first).toMatchObject({ value: { ...source, revision: 1, state: 'queued' } })
    expect(await ledger(lines).offer(source)).toEqual(first)
    expect(lines).toHaveLength(1)
  })

  it.each([
    ['anderer Inhalt', { ...source, fingerprint: 'b'.repeat(64) }, undefined, root],
    ['anderer Thread', { ...source, threadId: randomUUID() }, undefined, root],
    ['andere Fortsetzung', source, randomUUID(), root],
    ['anderer Checkout', source, undefined, { ...root, checkout: 'anderer' }]
  ])('meldet einen Konflikt: %s', async (_, offer, resumeOf, at) => {
    const lines: string[] = []
    await ledger(lines).offer(source)
    expect(await ledger(lines, at).offer(offer, resumeOf)).toEqual({ reason: 'conflict' })
    expect(lines).toHaveLength(1)
  })

  it('behandelt einen anderen Empfänger als eigene Zustellung', async () => {
    const lines: string[] = []
    await ledger(lines).offer(source)
    expect(await ledger(lines).offer({ ...source, recipient: 'agent:claude' })).toHaveProperty('value')
    expect(lines).toHaveLength(2)
  })
})

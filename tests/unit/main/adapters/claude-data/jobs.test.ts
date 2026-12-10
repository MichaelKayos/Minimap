import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { liveJobAttachId } from '@src/main/adapters/claude-data/jobs'
import { sid } from '@tests/fakes/session-id'

describe('liveJobAttachId', () => {
  const sessionId = sid('7be53172-d72c-4dd8-82d2-b5d0a6ad760c')

  it('nennt die kurze ID eines laufenden Jobs dieser Session, sonst nichts', async () => {
    const root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-job-')))
    try {
      const job = join(root, 'jobs', '7be53172')
      await mkdir(job, { recursive: true })
      const write = (state: object) => writeFile(join(job, 'state.json'), JSON.stringify({ sessionId, ...state }))

      await write({ state: 'idle' })
      expect(await liveJobAttachId(root, sessionId)).toBe('7be53172')
      await write({ state: 'stopped' })
      expect(await liveJobAttachId(root, sessionId)).toBeUndefined()
      await write({ state: 'idle', sessionId: '7be53172-0000-4000-8000-000000000000' })
      expect(await liveJobAttachId(root, sessionId)).toBeUndefined()
      expect(await liveJobAttachId(root, sid('ffffffff-d72c-4dd8-82d2-b5d0a6ad760c'))).toBeUndefined()
    } finally {
      await rm(root, { force: true, recursive: true })
    }
  })
})

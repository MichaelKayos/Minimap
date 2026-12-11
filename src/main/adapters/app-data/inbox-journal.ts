import { createHash } from 'node:crypto'
import { mkdir, open, stat, type FileHandle } from 'node:fs/promises'
import type { AbsolutePath } from '../../../shared/brands'
import type { InboxJournal, JournalRefusal, OpenInboxJournal } from '../../ports/inbox-journal'

type FileFor = (...parts: string[]) => AbsolutePath

export function inboxJournal(file: FileFor): OpenInboxJournal {
  return async (root) => {
    const name = createHash('sha256').update(root).digest('hex') + '.jsonl'
    await mkdir(file('agent-inbox'), { recursive: true, mode: 0o700 }).catch(() => undefined)
    const path = file('agent-inbox', name)
    const handle = await open(path, 'a+', 0o600).catch(() => undefined)
    if (!handle) return { reason: 'unavailable' }
    try {
      return await readyJournal(path, handle)
    } catch {
      await handle.close().catch(() => undefined)
      return { reason: 'unavailable' }
    }
  }
}

async function readyJournal(path: string, handle: FileHandle): Promise<InboxJournal> {
  const identity = await handle.stat()
  const bytes = await handle.readFile()
  const committed = bytes.lastIndexOf(10) + 1
  if (committed !== bytes.length) await repairTail(path, committed, identity)
  let expectedSize = committed
  const lines = committed
    ? bytes
        .subarray(0, committed - 1)
        .toString('utf8')
        .split('\n')
    : []
  const unavailable: JournalRefusal = { reason: 'unavailable' }
  return {
    lines,
    async append(line) {
      try {
        const current = await stat(path)
        if (identity.dev !== current.dev || identity.ino !== current.ino || expectedSize !== current.size)
          return unavailable
        await handle.appendFile(line + '\n', 'utf8')
        await handle.sync()
        expectedSize += Buffer.byteLength(line + '\n')
        return { ok: true }
      } catch {
        return unavailable
      }
    },
    async close() {
      await handle.close().catch(() => undefined)
    }
  }
}

async function repairTail(path: string, size: number, identity: { dev: number; ino: number }): Promise<void> {
  // Windows erlaubt das Kürzen nicht über den nur zum Anhängen geöffneten Deskriptor.
  const repair = await open(path, 'r+')
  try {
    const current = await repair.stat()
    if (identity.dev !== current.dev || identity.ino !== current.ino) throw new Error('Inbox-Journal ersetzt')
    await repair.truncate(size)
    await repair.sync()
  } finally {
    await repair.close()
  }
}

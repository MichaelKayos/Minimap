import { createHash } from 'node:crypto'
import { mkdir, open, readdir, readFile, stat, type FileHandle } from 'node:fs/promises'
import type { AbsolutePath } from '../../../shared/brands'
import type { InboxJournal, JournalRefusal, OpenInboxJournal } from '../../ports/inbox-journal'

type FileFor = (...parts: string[]) => AbsolutePath

export function inboxJournal(file: FileFor): OpenInboxJournal {
  const openJournal: OpenInboxJournal = async (root) => {
    const name = createHash('sha256').update(root).digest('hex') + '.jsonl'
    await mkdir(file('agent-inbox'), { recursive: true, mode: 0o700 }).catch(() => undefined)
    const path = file('agent-inbox', name)
    const handle = await open(path, 'a+', 0o600).catch(() => undefined)
    if (!handle) return { reason: 'unavailable' }
    const journal = await readyJournal(path, handle).catch((): JournalRefusal => ({ reason: 'unavailable' }))
    if ('reason' in journal) await handle.close().catch(() => undefined)
    return journal
  }
  openJournal.inspect = () => inspectJournals(file)
  return openJournal
}

function completeLines(bytes: Buffer, committed = bytes.lastIndexOf(10) + 1): string[] {
  return committed
    ? bytes
        .subarray(0, committed - 1)
        .toString('utf8')
        .split('\n')
    : []
}

async function* inspectJournals(file: FileFor): AsyncIterable<string> {
  const entries = await readdir(file('agent-inbox'), { withFileTypes: true }).catch(() => [])
  for (const entry of entries) {
    if (!entry.isFile() || !/^[0-9a-f]{64}\.jsonl$/.test(entry.name)) continue
    const bytes = await readFile(file('agent-inbox', entry.name)).catch(() => undefined)
    if (bytes) yield* completeLines(bytes)
  }
}

async function readyJournal(path: string, handle: FileHandle): Promise<InboxJournal | JournalRefusal> {
  const identity = await handle.stat()
  const bytes = await handle.readFile()
  const committed = bytes.lastIndexOf(10) + 1
  const unavailable: JournalRefusal = { reason: 'unavailable' }
  if (committed !== bytes.length && !(await repairTail(path, committed, identity))) return unavailable
  let expectedSize = committed
  const lines = completeLines(bytes, committed)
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

async function repairTail(path: string, size: number, identity: { dev: number; ino: number }): Promise<boolean> {
  // Windows erlaubt das Kürzen nicht über den nur zum Anhängen geöffneten Deskriptor.
  const repair = await open(path, 'r+')
  try {
    const current = await repair.stat()
    if (identity.dev !== current.dev || identity.ino !== current.ino) return false
    await repair.truncate(size)
    await repair.sync()
    return true
  } finally {
    await repair.close()
  }
}

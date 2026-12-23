/**
 * Ein Ersatz für das Gateway an der echten Pipe des Adapters: beantwortet jede
 * Nachricht des MCP-Prozesses mit `answer` und merkt sie sich. So prüfen die
 * Tests den Prozess ohne Gateway und Controller.
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { interactionsToolHost } from '@src/main/adapters/interactions-mcp/host'
import { absolutePath } from '@src/shared/brands'

export type PipeMessage = Record<string, unknown> & { id: number; op: string }

export async function gatewayStub(answer: (message: PipeMessage) => object) {
  const folder = mkdtempSync(join(tmpdir(), 'minimap-server-run-'))
  const received: PipeMessage[] = []
  const host = interactionsToolHost({
    folder: absolutePath(folder),
    packaged: false,
    system: process.platform,
    execPath: process.execPath,
    entry: 'index.js'
  })
  const listening = await host.listen(() => ({
    receive: async (raw) => {
      const message = raw as PipeMessage
      received.push(message)
      return { id: message.id, ...answer(message) }
    },
    closed: () => undefined
  }))
  if ('reason' in listening) throw new Error('Pipe geht nicht auf')
  return {
    address: listening.address,
    received,
    dispose() {
      listening.dispose()
      rmSync(folder, { recursive: true, force: true })
    }
  }
}

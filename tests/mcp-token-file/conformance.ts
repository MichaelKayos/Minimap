/**
 * Konformitätssuite für den Port `McpTokenFile` (mcp-server/03, Q9): was jede Datei des Tokens zusagt, der Adapter mit
 * Dateien (`nodeMcpTokenFile` in `src/main/adapters/mcp-http/token-file.ts`) wie der Ersatz `memoryTokenFile` aus
 * `tests/fakes/mcp-endpoint.ts`. Eine Umsetzung bringt eine Fabrik mit, die eine Datei ohne Token öffnet.
 */
import { describe, expect, it } from 'vitest'
import type { McpTokenFile } from '../../src/main/ports/mcp-endpoint'

const FIRST = 'mm_' + 'A'.repeat(43)
const SECOND = 'mm_' + 'B'.repeat(43)

export function mcpTokenFileConformance(name: string, open: () => Promise<McpTokenFile> | McpTokenFile): void {
  describe(`McpTokenFile: ${name}`, () => {
    it('liest ohne Datei nichts', async () => {
      expect(await (await open()).read()).toBeUndefined()
    })

    it('liest den geschriebenen Token genau so wieder', async () => {
      const file = await open()
      expect(await file.write(FIRST)).toEqual({ ok: true })
      expect(await file.read()).toBe(FIRST)
    })

    it('ein neuer Token ersetzt den alten ganz', async () => {
      const file = await open()
      await file.write(FIRST)
      expect(await file.write(SECOND)).toEqual({ ok: true })
      expect(await file.read()).toBe(SECOND)
    })
  })
}

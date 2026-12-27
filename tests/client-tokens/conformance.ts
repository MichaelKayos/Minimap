/**
 * Konformitätssuite für den Port `ClientTokenFile` (agenten-zugriff/15): was jede Datei der Client-Tokens zusagt, der
 * Adapter mit Dateien (`nodeClientTokenFile` in `src/main/adapters/app-data/client-token-file.ts`) wie der Ersatz
 * `memoryClientTokenFile` aus `tests/fakes/client-tokens.ts`. Eine Umsetzung bringt eine Fabrik mit, die eine Datei
 * ohne Einträge öffnet.
 */
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { clientIdSchema } from '../../src/shared/agent-api/caller'
import { absolutePath } from '../../src/shared/brands'
import type { ClientTokenFile, StoredClientToken } from '../../src/main/ports/client-tokens'

export const storedToken = (id: string, name = 'Codex'): StoredClientToken => ({
  clientId: v.parse(clientIdSchema, id),
  name,
  environment: absolutePath('/repo'),
  hash: 'a'.repeat(64),
  hint: 'mmc_AAAA…',
  createdAt: 1_000
})

export function clientTokenFileConformance(name: string, open: () => Promise<ClientTokenFile> | ClientTokenFile) {
  describe(`ClientTokenFile: ${name}`, () => {
    it('liest ohne Datei eine leere Liste', async () => {
      expect(await (await open()).read()).toEqual([])
    })

    it('liest die geschriebene Liste genau so wieder', async () => {
      const file = await open()
      const entries = [storedToken('c1'), storedToken('c2', 'Codex')]
      expect(await file.write(entries)).toEqual({ ok: true })
      expect(await file.read()).toEqual(entries)
    })

    it('eine neue Liste ersetzt die alte ganz', async () => {
      const file = await open()
      await file.write([storedToken('c1'), storedToken('c2')])
      await file.write([storedToken('c3')])
      expect(await file.read()).toEqual([storedToken('c3')])
    })
  })
}

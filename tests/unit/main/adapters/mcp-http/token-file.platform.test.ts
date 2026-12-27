/** Die Datei mit dem Token des MCP-Endpunkts (mcp-server/03, Q9): in den Nutzerdaten, Rechte 0600 unter macOS und Linux. */
import { chmod, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { nodeMcpTokenFile } from '@src/main/adapters/mcp-http/token-file'
import { mcpTokenFileConformance } from '@tests/mcp-token-file/conformance'

let root: string

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'mcp-token-'))
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

mcpTokenFileConformance('nodeMcpTokenFile', () => nodeMcpTokenFile(join(root, 'mcp-endpoint', 'token')))

describe('Token-Datei', () => {
  it('liest ohne Datei nichts', async () => {
    expect(await nodeMcpTokenFile(join(root, 'mcp-endpoint', 'token')).read()).toBeUndefined()
  })

  it('schreibt den Token, legt den Ordner an und liest ihn wieder', async () => {
    const file = join(root, 'mcp-endpoint', 'token')
    const tokens = nodeMcpTokenFile(file)
    expect(await tokens.write('mm_eins')).toEqual({ ok: true })
    expect(await tokens.read()).toBe('mm_eins')
    expect(await readFile(file, 'utf8')).toBe('mm_eins\n')
  })

  it.skipIf(process.platform === 'win32')(
    'gibt der Datei die Rechte 0600, auch beim Ersetzen einer offenen',
    async () => {
      const file = join(root, 'token')
      await writeFile(file, 'alt', { mode: 0o644 })
      const tokens = nodeMcpTokenFile(file)
      await tokens.write('mm_zwei')
      expect((await stat(file)).mode & 0o777).toBe(0o600)
      expect(await tokens.read()).toBe('mm_zwei')
    }
  )

  it.skipIf(process.platform === 'win32')(
    'setzt eine vorhandene Datei mit zu offenen Rechten beim Lesen auf 0600',
    async () => {
      const file = join(root, 'token')
      await writeFile(file, 'mm_vier\n')
      await chmod(file, 0o644)
      expect(await nodeMcpTokenFile(file).read()).toBe('mm_vier')
      expect((await stat(file)).mode & 0o777).toBe(0o600)
    }
  )

  it('meldet einen Fehler beim Schreiben als write-failed', async () => {
    const blocker = join(root, 'datei')
    await writeFile(blocker, '')
    expect(await nodeMcpTokenFile(join(blocker, 'token')).write('mm_drei')).toEqual({ reason: 'write-failed' })
  })
})

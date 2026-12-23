/** Die Datei der Client-Tokens (agenten-zugriff/15): in den Nutzerdaten, nur Hashes, Rechte 0600 unter macOS und Linux. */
import { chmod, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { nodeClientTokenFile } from '@src/main/adapters/app-data/client-token-file'
import { clientTokenFileConformance, storedToken } from '@tests/client-tokens/conformance'

let root: string

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'client-tokens-'))
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

clientTokenFileConformance('nodeClientTokenFile', () => nodeClientTokenFile(join(root, 'agent-api', 'clients.json')))

describe('Datei der Client-Tokens', () => {
  it('schreibt Fassung und Einträge als JSON und legt den Ordner an', async () => {
    const file = join(root, 'agent-api', 'clients.json')
    expect(await nodeClientTokenFile(file).write([storedToken('c1')])).toEqual({ ok: true })
    expect(JSON.parse(await readFile(file, 'utf8'))).toEqual({ version: 1, tokens: [storedToken('c1')] })
  })

  it('lässt ungültige Einträge weg und behält die gültigen', async () => {
    const file = join(root, 'clients.json')
    const broken = { ...storedToken('c2'), hash: 'kein-hash' }
    await writeFile(file, JSON.stringify({ version: 1, tokens: [storedToken('c1'), broken, 'text', null] }))
    expect(await nodeClientTokenFile(file).read()).toEqual([storedToken('c1')])
  })

  it.each([
    ['kein JSON', '{'],
    ['falsche Form', '[]'],
    ['neuere Fassung', JSON.stringify({ version: 2, tokens: [] })]
  ])('meldet eine Datei mit %s als unreadable', async (_fall, text) => {
    const file = join(root, 'clients.json')
    await writeFile(file, text)
    expect(await nodeClientTokenFile(file).read()).toEqual({ reason: 'unreadable' })
  })

  it.skipIf(process.platform === 'win32')(
    'gibt der Datei die Rechte 0600, auch beim Ersetzen einer offenen',
    async () => {
      const file = join(root, 'clients.json')
      await writeFile(file, JSON.stringify({ version: 1, tokens: [] }), { mode: 0o644 })
      await nodeClientTokenFile(file).write([storedToken('c1')])
      expect((await stat(file)).mode & 0o777).toBe(0o600)
    }
  )

  it.skipIf(process.platform === 'win32')('setzt eine zu offene Datei beim Lesen auf 0600', async () => {
    const file = join(root, 'clients.json')
    await writeFile(file, JSON.stringify({ version: 1, tokens: [] }))
    await chmod(file, 0o644)
    await nodeClientTokenFile(file).read()
    expect((await stat(file)).mode & 0o777).toBe(0o600)
  })

  it('meldet einen Fehler beim Schreiben als write-failed', async () => {
    const blocker = join(root, 'datei')
    await writeFile(blocker, '')
    expect(await nodeClientTokenFile(join(blocker, 'clients.json')).write([])).toEqual({ reason: 'write-failed' })
  })
})

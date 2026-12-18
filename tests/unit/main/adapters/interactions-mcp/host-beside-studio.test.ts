/**
 * Mit eingeschalteten Interaktionen bleiben Studio und Inbox unberührt: Der Host
 * von `minimap-interactions` hat eigene Pipe und eigenen Ordner, und das
 * Aufräumen beim Start löscht nur seine eigenen Dateien, nie die Datei für
 * `--mcp-config` eines laufenden Studio-Zugs, nie Dateien der Inbox und nie die
 * Konfiguration von Claude des Nutzers. Die Pipe der Inbox nimmt danach weiter an.
 */
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createConnection } from 'node:net'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { endpoint, listen } from '@src/main/adapters/app-data/inbox-pipe'
import { interactionsToolHost } from '@src/main/adapters/interactions-mcp/host'
import { studioToolHost } from '@src/main/adapters/studio-tool/host'
import { absolutePath } from '@src/shared/brands'

const folders: string[] = []

/** Alle Dateien unter `root` mit Inhalt, ohne die Ordner der beiden Hosts. */
function snapshot(root: string): Record<string, string> {
  const files: Record<string, string> = {}
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    const path = join(entry.parentPath, entry.name)
    const name = relative(root, path).replaceAll('\\', '/')
    if (entry.isFile() && !/^(studio|interactions)-tool\//.test(name)) files[name] = readFileSync(path, 'utf8')
  }
  return files
}

/** Lässt sich die Pipe öffnen? */
const reachable = (path: string) =>
  new Promise<boolean>((done) => {
    const socket = createConnection(path)
    socket.once('connect', () => {
      socket.destroy()
      done(true)
    })
    socket.once('error', () => done(false))
  })
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true })
})

it('eigener Ordner und eigene Pipe; das Aufräumen lässt das Studio stehen', async () => {
  const base = mkdtempSync(join(tmpdir(), 'minimap-hosts-'))
  folders.push(base)
  const common = { packaged: false, system: process.platform, execPath: process.execPath, entry: 'index.js' }
  const studio = studioToolHost({ ...common, folder: absolutePath(join(base, 'studio-tool')) })
  const interactions = interactionsToolHost({ ...common, folder: absolutePath(join(base, 'interactions-tool')) })
  const studioConfig = await studio.writeConfig('studio-zug', '{"mcpServers":{}}')
  const interactionConfig = await interactions.writeConfig('lauf-1', '{"mcpServers":{}}')
  if (typeof studioConfig !== 'string' || typeof interactionConfig !== 'string') throw new Error('nicht geschrieben')
  writeFileSync(join(base, 'interactions-tool', 'notizen.txt'), 'fremd')

  await interactions.clearConfigs()

  expect(existsSync(studioConfig)).toBe(true)
  expect(existsSync(interactionConfig)).toBe(false)
  expect(readdirSync(join(base, 'interactions-tool'))).toEqual(['notizen.txt'])
  const studioPipe = await studio.listen(() => ({ receive: async () => ({}), closed: () => undefined }))
  const interactionPipe = await interactions.listen(() => ({ receive: async () => ({}), closed: () => undefined }))
  if ('reason' in studioPipe || 'reason' in interactionPipe) throw new Error('Pipe geht nicht auf')
  expect(interactionPipe.address).not.toBe(studioPipe.address)
  expect(studio.server?.args).toContain('--minimap-mcp-server=studio')
  expect(interactions.server?.args).toContain('--minimap-mcp-server=interactions')
  studioPipe.dispose()
  interactionPipe.dispose()
})

it('Inbox und Konfiguration von Claude bleiben unberührt; die Pipe der Inbox nimmt weiter an', async () => {
  const base = mkdtempSync(join(tmpdir(), 'minimap-hosts-'))
  folders.push(base)
  // Dateien der Inbox in den App-Daten und die Konfiguration von Claude in einem Benutzerordner.
  for (const folder of ['inbox-owners', 'inbox-identities', 'home/.claude'])
    mkdirSync(join(base, folder), { recursive: true })
  writeFileSync(join(base, 'inbox-owners', randomUUID()), '{"pid":1}')
  writeFileSync(join(base, 'inbox-identities', 'claims-a'), 'marke')
  writeFileSync(join(base, 'home', '.claude.json'), '{"mcpServers":{"eigen":{}}}')
  writeFileSync(join(base, 'home', '.claude', 'settings.json'), '{"hooks":{}}')
  const inboxPipe = endpoint(randomUUID())
  const closeInbox = await listen(inboxPipe, 'a'.repeat(64), async () => ({ ok: true }))
  const before = snapshot(base)

  const interactions = interactionsToolHost({
    packaged: false,
    system: process.platform,
    execPath: process.execPath,
    entry: 'index.js',
    folder: absolutePath(join(base, 'interactions-tool'))
  })
  await interactions.writeConfig('lauf-1', '{"mcpServers":{}}')
  await interactions.clearConfigs()
  const pipe = await interactions.listen(() => ({ receive: async () => ({}), closed: () => undefined }))
  if ('reason' in pipe) throw new Error('Pipe geht nicht auf')

  expect(snapshot(base)).toEqual(before)
  expect(pipe.address).not.toBe(inboxPipe)
  expect(await reachable(inboxPipe)).toBe(true)
  pipe.dispose()
  await closeInbox()
})

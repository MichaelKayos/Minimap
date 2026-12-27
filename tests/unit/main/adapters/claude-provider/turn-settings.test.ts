import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { claudeTurnSettings } from '@src/main/adapters/claude-provider'

let base: string
const directories = { claudeDir: () => base, managedSettingsDir: () => base }
beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'inbox-programm-'))
  await mkdir(join(base, 'bin'))
  vi.stubGlobal('process', { ...process, resourcesPath: base })
})
afterEach(async () => {
  vi.unstubAllGlobals()
  await rm(base, { recursive: true, force: true })
})
it.each(['win32', 'darwin', 'linux'] as const)('akzeptiert unter %s nur die Paketdatei des Systems', async (id) => {
  const command = claudeTurnSettings({ ...directories, id }).managedMcpCommand!
  expect(await command()).toBeUndefined()
  const path = join(base, 'bin', id === 'win32' ? 'minimap-inbox.exe' : 'minimap-inbox')
  await writeFile(path, 'Prüfdatei')
  expect(await command()).toBe(path)
})
it('verwirft Verzeichnisse, fehlende Systeme und relative Ressourcenpfade', async () => {
  const command = claudeTurnSettings({ ...directories, id: 'linux' }).managedMcpCommand!
  await mkdir(join(base, 'bin', 'minimap-inbox'))
  expect(await command()).toBeUndefined()
  expect(await claudeTurnSettings(directories).managedMcpCommand!()).toBeUndefined()
  vi.stubGlobal('process', { ...process, resourcesPath: 'relativ' })
  expect(await command()).toBeUndefined()
})

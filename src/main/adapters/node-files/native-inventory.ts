import { isClaudeInstance } from '../../../shared/accounts/instance'
import { homedir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { is } from 'valibot'
import { absolutePath, type AbsolutePath, type EntryPath } from '../../../shared/brands'
import { inventoryName, type Inventory, type InventoryRecord } from '../../../shared/sessions/native-inventory'
import { relativePath } from '../../../shared/workflow/paths'
import type { HostPlatform } from '../../ports/host-platform'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { InventoryReader } from '../../ports/native-inventory'
import { inventorySettings } from './inventory-settings'

type Files = Pick<EnvironmentFiles, 'resolve' | 'readText' | 'list'>
type Location = InventoryRecord['location']
type Host = Pick<HostPlatform, 'managedSettingsDir'> & {
  /** Der Konfigurationsordner der Instanz; leer: kein Ordner. */
  claudeDir(instanceId: string): string
}
type Roots = { home: string; codex: string }
const maxBytes = 131072
const limit = 256
const maxEntries = 64

// Nur gewöhnliche Dateien im erwarteten Ordner prüfen, keine Umleitungen.
async function checked(files: Files, root: AbsolutePath, path: string, result: Inventory) {
  const entry = relativePath(path)
  if (!entry || entry !== path) return
  const found = await files.resolve(root, entry)
  if (found.kind === 'absent' || (found.kind === 'unreachable' && found.reason === 'missing')) return
  if (found.kind === 'entry' && found.path === join(root, path) && found.target === found.path) return entry
  result.partial = true
}

function reader(files: Files, result: Inventory, root: AbsolutePath, source: InventoryRecord['source']) {
  function add(row: Omit<InventoryRecord, 'source'>) {
    if (result.records.length >= limit) result.partial = true
    else result.records.push({ ...row, source })
  }
  async function content(path: string) {
    const entry = await checked(files, root, path, result)
    if (!entry) return
    const value = await files.readText(root, entry, { maxBytes })
    if ('reason' in value) {
      result.partial = true
      return
    }
    return { entry, text: value.text, version: value.version }
  }
  async function config(location: Location, path: string = location) {
    const file = await content(path)
    if (!file) return
    const rows = inventorySettings(file.text, location)
    if (!rows) {
      result.partial = true
      return
    }
    for (const row of rows) add({ ...row, location, ...(row.category === 'mcp' ? { version: file.version } : {}) })
  }
  async function instruction(location: Location, path: string = location, name: string = location) {
    const data = await content(path)
    if (!data?.text.trim()) return
    add({
      category: 'instructions',
      location,
      name,
      state: 'found',
      ...(source === 'project' ? { entry: data.entry, version: data.version } : {})
    })
  }
  async function children(entry: EntryPath, location: 'skills' | 'rules') {
    const names = await files.list(root, entry)
    if ('reason' in names) {
      result.partial = true
      return
    }
    if (names.length > maxEntries) result.partial = true
    for (const { name, kind } of names.slice(0, maxEntries)) {
      if (!is(inventoryName, name)) continue
      const path = entry + '/' + name
      if (location === 'rules' && kind === 'file' && name.endsWith('.md')) await instruction(location, path, name)
      if (location === 'skills' && kind === 'folder' && (await checked(files, root, path + '/SKILL.md', result)))
        add({ category: 'skills', location, state: 'found', name })
    }
  }
  async function directory(location: 'skills' | 'rules' | 'memories', path: string = location) {
    const entry = await checked(files, root, path, result)
    if (!entry) return
    if (location === 'memories') add({ category: 'memory', location, state: 'found', name: location })
    else await children(entry, location)
  }
  return { config, instruction, directory }
}

function local(files: Files, result: Inventory, base: string, source: InventoryRecord['source']) {
  if (!base) return
  if (isAbsolute(base)) return reader(files, result, absolutePath(base), source)
  result.partial = true
}
async function claude(files: Files, host: Host, result: Inventory, cwd: AbsolutePath) {
  const project = reader(files, result, cwd, 'project')
  const user = local(files, result, host.claudeDir(result.provider), 'user')
  const managed = local(files, result, host.managedSettingsDir(), 'managed')
  await project.instruction('CLAUDE.md')
  await project.instruction('CLAUDE.local.md')
  await project.instruction('CLAUDE.md', '.claude/CLAUDE.md')
  await project.config('.mcp.json')
  await project.config('settings.json', '.claude/settings.json')
  await project.config('settings.local.json', '.claude/settings.local.json')
  await project.directory('rules', '.claude/rules')
  await project.directory('skills', '.claude/skills')
  await user?.instruction('CLAUDE.md')
  await user?.config('settings.json')
  await user?.config('plugins/installed_plugins.json')
  await user?.directory('skills')
  await user?.directory('rules')
  await managed?.instruction('CLAUDE.md')
  await managed?.config('managed-settings.json')
  await managed?.config('managed-mcp.json')
}
async function codex(files: Files, roots: Roots, result: Inventory, cwd: AbsolutePath) {
  const project = reader(files, result, cwd, 'project')
  const user = local(files, result, roots.codex, 'user')
  const agents = local(files, result, roots.home, 'agents')
  await project.instruction('AGENTS.override.md')
  await project.instruction('AGENTS.md')
  await project.config('config.toml', '.codex/config.toml')
  await project.directory('skills', '.agents/skills')
  await user?.instruction('AGENTS.override.md')
  await user?.instruction('AGENTS.md')
  await user?.config('config.toml')
  await user?.directory('skills')
  await user?.directory('memories')
  await agents?.directory('skills', '.agents/skills')
}
export function nativeInventory(
  host: Host,
  files: Files,
  roots: Roots = { home: homedir(), codex: process.env['CODEX_HOME'] || join(homedir(), '.codex') }
): InventoryReader {
  return async (provider, cwd) => {
    const result: Inventory = { provider, records: [], partial: false }
    if (isClaudeInstance(provider)) await claude(files, host, result, cwd)
    else if (provider === 'codex') await codex(files, roots, result, cwd)
    else result.partial = true
    return result
  }
}

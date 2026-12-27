import { it, expect } from 'vitest'
import { mkdir, mkdtemp, writeFile, rm, realpath } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { parse, is } from 'valibot'
import { absolutePath } from '@src/shared/brands'
import { nativeInventory } from '@src/main/adapters/node-files/native-inventory'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { inventory } from '@src/shared/sessions/native-inventory'

async function setup(cleanup: (fn: () => Promise<void>) => void) {
  const home = await realpath(await mkdtemp(join(tmpdir(), 'inventory-')))
  cleanup(() => rm(home, { recursive: true, force: true }))
  const cwd = absolutePath(join(home, 'repo'))
  const host = { claudeDir: () => join(home, 'claude'), managedSettingsDir: () => join(home, 'managed') }
  const roots = { home, codex: join(home, 'codex') }
  const reader = nativeInventory(host, environmentFiles, roots)
  async function write(path: string, text: string) {
    const file = join(home, path)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, text)
  }
  return { write, cwd, reader, host, roots }
}

it('liest Claude-Metadaten getrennt von Befehlen, Umgebungswerten, Inhalten und Zugangsdaten', async ({
  onTestFinished
}) => {
  const { write, cwd, reader } = await setup(onTestFinished)
  await write('repo/CLAUDE.md', 'secret')
  await write('repo/.claude/rules/ui.md', 'secret')
  await write('repo/.claude/skills/draft/SKILL.md', 'secret')
  await write(
    'repo/.mcp.json',
    JSON.stringify({ mcpServers: { design: { command: 'secret', env: { token: 'secret' } }, 'sk-secret': {} } })
  )
  await write(
    'repo/.claude/settings.local.json',
    JSON.stringify({ enabledPlugins: { 'review@demo': false }, autoMemoryEnabled: false })
  )
  await write('managed/managed-mcp.json', JSON.stringify({ mcpServers: { company: { url: 'secret' } } }))
  await write('claude/CLAUDE.md', 'secret')
  await write(
    'claude/plugins/installed_plugins.json',
    JSON.stringify({ plugins: { 'reports@local': [{ installPath: 'secret' }] } })
  )
  const data = parse(inventory, await reader('claude', cwd))
  expect(data.partial).toBe(false)
  expect(JSON.stringify(data)).not.toContain('secret')
  expect(data.records).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ category: 'skills', name: 'draft' }),
      expect.objectContaining({ category: 'mcp', name: 'design', source: 'project' }),
      expect.objectContaining({ category: 'mcp', name: 'company', source: 'managed' }),
      expect.objectContaining({ category: 'plugins', name: 'review@demo', state: 'disabled' }),
      expect.objectContaining({ category: 'plugins', name: 'reports@local', source: 'user' }),
      expect.objectContaining({ category: 'memory', state: 'disabled' })
    ])
  )
  expect(data.records.filter((row) => row.entry).map((row) => row.entry)).toEqual(['CLAUDE.md', '.claude/rules/ui.md'])
})
it('beschränkt Codex auf Metadaten aus festgelegten Konfigurationsquellen', async ({ onTestFinished }) => {
  const { write, cwd, reader } = await setup(onTestFinished)
  await write('repo/AGENTS.md', 'secret')
  await write(
    'repo/.codex/config.toml',
    '[mcp_servers.git]\ncommand="secret"\nenabled=false\n[mcp_servers.git.env]\nAPI_KEY="secret"\n[plugins."design@example"]\nenabled=true\n[features]\nmemories=true'
  )
  await write('codex/config.toml', '[mcp_servers.user]\nurl="secret"')
  await write('.agents/skills/report/SKILL.md', 'secret')
  await write('repo/.agents/skills/design/SKILL.md', 'secret')
  await write('codex/AGENTS.override.md', 'secret')
  await write('codex/memories/MEMORY.md', 'secret')
  const result = parse(inventory, await reader('codex', cwd))
  expect(result.partial).toBe(false)
  expect(result.records).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ name: 'AGENTS.md', entry: 'AGENTS.md' }),
      expect.objectContaining({ name: 'git', state: 'disabled' }),
      expect.objectContaining({ name: 'design@example', category: 'plugins' }),
      expect.objectContaining({ name: 'user', source: 'user' }),
      expect.objectContaining({ name: 'report', source: 'agents' }),
      expect.objectContaining({ name: 'design', source: 'project' }),
      expect.objectContaining({ name: 'memories', category: 'memory' })
    ])
  )
  expect(JSON.stringify(result)).not.toContain('secret')
})
it('überspringt Umleitungen und ungültige oder übergroße Konfigurationen', async ({ onTestFinished }) => {
  const { write, cwd, reader, host, roots } = await setup(onTestFinished)
  await write('repo/AGENTS.md', 'x'.repeat(131073))
  await write('repo/.codex/config.toml', 'not valid')
  await write('codex/config.toml', '[mcp_servers.invalid')
  expect(await reader('codex', cwd)).toEqual({ provider: 'codex', records: [], partial: true })
  const redirect = nativeInventory(
    host,
    { ...environmentFiles, resolve: async () => ({ kind: 'link', path: cwd, to: 'outside' }) },
    roots
  )
  expect(await redirect('claude', cwd)).toEqual({ provider: 'claude', records: [], partial: true })
  expect(
    is(inventory, {
      provider: 'codex',
      partial: false,
      records: [
        {
          source: 'project',
          location: 'AGENTS.md',
          state: 'found',
          category: 'instructions',
          name: 'demo',
          entry: '../AGENTS.md'
        }
      ]
    })
  ).toBe(false)
})

// Spike agentenwerkzeuge/01: welcher Schalter der nativen Argumente hält den MCP-Server fern?
// Je Variante ein kurzer Haiku-Lauf (Antwort "OK"), gelesen wird nur das init-Ereignis.
// Aufruf: node bisect-native.mjs
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { makeEnvironment } from './fixture.mjs'
import { startGateway } from './gateway.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const env = makeEnvironment('minimap-spike-bisect-')
const gateway = await startGateway({ root: env, toolsFolder: join(here, 'tools') })
const folder = mkdtempSync(join(tmpdir(), 'minimap-spike-config-'))
const TOOL = 'mcp__spike__read_scratch_file'
const settings = JSON.stringify({ disableAllHooks: true, autoMemoryEnabled: false, permissions: { allow: [TOOL] } })
const base = (config) => ['-p', 'Answer only: OK', '--verbose', '--output-format', 'stream-json', '--tools', 'Read,Glob,Grep',
  '--permission-mode', 'default', '--strict-mcp-config', '--mcp-config', config, '--settings', settings,
  '--model', 'haiku', '--no-session-persistence', '--max-turns', '1']
const variants = {
  'alle drei (--safe-mode, --setting-sources "", --restricted)': ['--safe-mode', '--setting-sources', '', '--restricted'],
  'ohne --safe-mode': ['--setting-sources', '', '--restricted'],
  'ohne --restricted': ['--safe-mode', '--setting-sources', ''],
  'nur --setting-sources ""': ['--setting-sources', ''],
  'nur --restricted': ['--restricted'],
  'nur --safe-mode': ['--safe-mode']
}
for (const [label, flags] of Object.entries(variants)) {
  const config = join(folder, `${Math.random().toString(36).slice(2)}.json`)
  const token = gateway.mint(label, ['read:.scratch'])
  writeFileSync(config, JSON.stringify({ mcpServers: { spike: { command: process.execPath, args: [join(here, 'server.mjs')], env: { MINIMAP_SPIKE_PIPE: gateway.address, MINIMAP_SPIKE_TOKEN: token } } } }))
  const out = await new Promise((done) => {
    let text = ''
    const child = spawn('claude', [...flags, ...base(config)], { cwd: env, stdio: ['ignore', 'pipe', 'pipe'] })
    child.stdout.on('data', (chunk) => (text += chunk))
    child.on('exit', () => done(text))
  })
  const init = out.split('\n').map((line) => { try { return JSON.parse(line) } catch { return {} } }).find((e) => e.subtype === 'init')
  console.log(`${label.padEnd(62)} → mcp_servers ${JSON.stringify(init?.mcp_servers ?? 'kein init')}, mcp tools ${(init?.tools ?? []).filter((t) => t.startsWith('mcp__')).join(',') || '-'}`)
}
gateway.dispose()
rmSync(folder, { recursive: true, force: true })
rmSync(env, { recursive: true, force: true })

import { isClaudeInstance } from '../../../shared/accounts/instance'
import { createHash } from 'node:crypto'
import { stat, realpath, readFile } from 'node:fs/promises'
import { isAbsolute, join, delimiter, basename, resolve } from 'node:path'
import { homedir } from 'node:os'
import * as v from 'valibot'
import type { AbsolutePath } from '../../../shared/brands'
import { absolutePath } from '../../../shared/brands'
import { relativePath } from '../../../shared/workflow/paths'
import type { ExtensionTarget } from '../../../shared/sessions/native-extensions'
import type { ExtensionFailure, ExtensionServer } from '../../ports/native-extensions'
import type { HostPlatform } from '../../ports/host-platform'
import type { EnvironmentFiles } from '../../ports/environment-files'
import { parseSettings } from '../node-files/inventory-settings'
import { pathPlatform } from '../platform'

export type Environment = Pick<HostPlatform, 'managedSettingsDir'> & {
  /** Der Konfigurationsordner der Instanz; leer: kein Ordner. */
  claudeDir(instanceId: string): string
}
export type Files = Pick<EnvironmentFiles, 'resolve' | 'readText'>
type Transport =
  | { kind: 'http'; url: string }
  | { kind: 'stdio'; executable: string; args: string[]; signature: string }
type Resolved = ExtensionServer & { spec: Transport }

const flags = { enabled: v.optional(v.literal(true)), disabled: v.optional(v.literal(false)) }
const config = v.union([
  v.strictObject({
    ...flags,
    type: v.optional(v.literal('stdio')),
    command: v.string(),
    args: v.optional(v.array(v.string()), [])
  }),
  v.strictObject({ ...flags, type: v.optional(v.picklist(['http', 'streamable-http'])), url: v.string() })
])
const unsupported = { reason: 'unsupported' } as const
const changed = { reason: 'changed' } as const

function source(host: Environment, provider: string, cwd: AbsolutePath, target: ExtensionTarget) {
  const { location, source } = target
  if (provider === 'codex' && location === 'config.toml') {
    if (source === 'project') return { root: cwd, file: '.codex/config.toml' }
    if (source === 'user') return { root: process.env['CODEX_HOME'] || join(homedir(), '.codex'), file: location }
  }
  if (!isClaudeInstance(provider)) return
  return claudeSource(host, provider, cwd, target)
}
function claudeSource(host: Environment, provider: string, cwd: AbsolutePath, target: ExtensionTarget) {
  const { location, source } = target
  if (source === 'project' && location === '.mcp.json') return { root: cwd, file: location }
  if (source === 'project' && (location === 'settings.json' || location === 'settings.local.json'))
    return { root: cwd, file: '.claude/' + location }
  if (source === 'user' && location === 'settings.json') return { root: host.claudeDir(provider), file: location }
  if (source === 'managed' && (location === 'managed-mcp.json' || location === 'managed-settings.json'))
    return { root: host.managedSettingsDir(), file: location }
}
function local(path: string) {
  return isAbsolute(path) && !/^[/\\]{2}/.test(path) && !/\p{C}|[$%]/u.test(path)
}
async function raw(files: Files, selection: { root: string; file: string }, target: ExtensionTarget) {
  if (!local(selection.root)) return
  const root = absolutePath(selection.root)
  const path = relativePath(selection.file)
  if (!path) return
  const found = await files.resolve(root, path)
  if (found.kind !== 'entry' || found.path !== join(root, path) || found.target !== found.path) return
  const response = await files.readText(root, path, { maxBytes: 131072 })
  if ('reason' in response || response.version !== target.version) return
  const data = parseSettings(response.text, target.location)
  const servers = target.location === 'config.toml' ? data?.mcp_servers : data?.mcpServers
  if (servers && Object.hasOwn(servers, target.name)) return servers[target.name]
}

// Nur direkte lokale Programme, keine Shell, keine Paketsuche und keine
// Umgebungsersetzung aus dem Projekt. Der Dialog zeigt den vollständigen Aufruf.
async function program(command: string) {
  if (local(command)) return realpath(command)
  if (!/^(?:node|python3?)(?:\.exe)?$/i.test(command)) return
  const name = pathPlatform === 'win32' && !command.endsWith('.exe') ? command + '.exe' : command
  for (const folder of (process.env['PATH'] ?? '').split(delimiter).slice(0, 128)) {
    if (!local(folder)) continue
    const path = await realpath(join(folder, name)).catch(() => undefined)
    if (path) return path
  }
}
async function identify(path: string) {
  if (!local(path)) return
  const file = await stat(path)
  if (!file.isFile()) return
  return [file.dev, file.ino, file.size, file.mtimeMs, file.ctimeMs].join(':')
}
async function script(path: string, cwd: string) {
  if (!/\.(?:mjs|cjs|js|py)$/i.test(path) || path.startsWith('-')) return
  if (!local(path) && relativePath(path) !== path) return
  const file = resolve(cwd, path)
  if (!local(file) || (await realpath(file)) !== file) return
  const info = await stat(file)
  if (!info.isFile() || info.size > 4194304) return
  return {
    file,
    hash: createHash('sha256')
      .update(await readFile(file))
      .digest('hex')
  }
}
async function stdio(command: string, args: string[], cwd: string): Promise<Transport | undefined> {
  const executable = await program(command)
  if (
    !executable ||
    /\.(cmd|bat|ps1)$/i.test(executable) ||
    /^(?:cmd|powershell|pwsh|sh|bash|zsh|npx|npm|uvx)(?:\.exe)?$/i.test(basename(executable))
  )
    return
  const stamp = await identify(executable)
  if (!stamp) return
  const tail = args.at(-1) === '--stdio' ? ['--stdio'] : []
  const parts = args.slice(0, args.length - tail.length)
  if (!parts.length && local(command)) return { kind: 'stdio', executable, args: tail, signature: stamp }
  if (parts.length !== 1 || !parts[0] || !/^(?:node|python3?)(?:\.exe)?$/i.test(basename(executable))) return
  const file = await script(parts[0], cwd)
  if (file) return { kind: 'stdio', executable, args: [file.file, ...tail], signature: stamp + ':' + file.hash }
}
function loopback(url: string): Transport | undefined {
  const match = /^http:\/\/(?:127\.0\.0\.1|localhost|\[::1\]):([1-9]\d{0,4})\/mcp\/?$/.exec(url)
  if (!match || Number(match[1]) > 65535) return
  return { kind: 'http', url }
}
function descriptor(spec: Transport, target: ExtensionTarget): Resolved | ExtensionFailure {
  const command =
    spec.kind === 'http' ? spec.url : [spec.executable, ...spec.args].map((path) => JSON.stringify(path)).join(' ')
  if (command.length > 4096) return unsupported
  const fingerprint = createHash('sha256')
    .update(JSON.stringify([spec, target.version]))
    .digest('hex')
  return { spec, command, transport: spec.kind, fingerprint }
}

export async function resolveServer(
  host: Environment,
  files: Files,
  provider: string,
  cwd: AbsolutePath,
  target: ExtensionTarget
): Promise<Resolved | ExtensionFailure> {
  try {
    const path = source(host, provider, cwd, target)
    if (!path) return unsupported
    const settings = await raw(files, path, target)
    if (!settings) return changed
    const result = v.safeParse(config, settings)
    if (!result.success) return unsupported
    const record = result.output
    const spec = 'url' in record ? loopback(record.url) : await stdio(record.command, record.args, cwd)
    return spec ? descriptor(spec, target) : unsupported
  } catch {
    return { reason: 'unavailable' }
  }
}

import { execFile } from 'node:child_process'
import { access, stat } from 'node:fs/promises'
import { constants } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { delimiter, isAbsolute, join } from 'node:path'
import { promisify } from 'node:util'
import { parsedJson } from '../../../shared/workflow/repo-config'
import type { AccountQuota } from '../../ports/account-quota'
import type { HostPlatform } from '../../ports/host-platform'
import { resolveCodex } from '../codex/terminal'
import { claudeQuota } from './claude'
import { codexQuota } from './codex'
import { antigravityWindows } from './parse'

type QuotaPlatform = Pick<HostPlatform, 'id' | 'printClaude'>

function directories(platform: QuotaPlatform) {
  const dirs = [join(homedir(), '.local', 'bin'), join(homedir(), '.agy', 'bin'), '/opt/homebrew/bin', '/usr/local/bin']
  if (platform.id === 'win32' && process.env['LOCALAPPDATA'])
    dirs.unshift(join(process.env['LOCALAPPDATA'], 'agy', 'bin'))
  const path = (process.env['PATH'] ?? '').split(delimiter)
  return [...new Set([...dirs, ...path])].filter(isAbsolute)
}

async function executable(file: string) {
  try {
    await access(file, constants.X_OK)
    return (await stat(file)).isFile()
  } catch {
    return false
  }
}

async function locate(platform: QuotaPlatform, name: string) {
  for (const dir of directories(platform)) {
    const file = join(dir, platform.id === 'win32' ? name + '.exe' : name)
    if (await executable(file)) return file
  }
  return undefined
}

async function antigravity(platform: QuotaPlatform, signal: AbortSignal) {
  const file = await locate(platform, 'agy')
  if (!file) return []
  const child = promisify(execFile)(file, ['usage', '--json'], {
    cwd: tmpdir(),
    windowsHide: true,
    signal,
    maxBuffer: 524288
  })
  child.child.stdin?.end()
  const { stdout } = await child
  return antigravityWindows(parsedJson(stdout))
}
export function accountQuotas(platform: QuotaPlatform, configured: () => string | undefined): AccountQuota[] {
  return [
    { id: 'claude', read: (signal) => claudeQuota(platform, signal) },
    {
      id: 'codex',
      async read(signal) {
        const binary = await resolveCodex(platform.id, configured())
        const file =
          platform.id === 'win32' ? ('value' in binary ? binary.value : undefined) : await locate(platform, 'codex')
        return file ? codexQuota(file, signal) : []
      }
    },
    {
      id: 'antigravity',
      installed: async () => !!(await locate(platform, 'agy')),
      read: (signal) => antigravity(platform, signal)
    }
  ]
}

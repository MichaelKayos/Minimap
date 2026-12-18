import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import { isAbsolute, join } from 'node:path'
import { access, mkdir, stat } from 'node:fs/promises'
import { probeProtocol, qualified, type Evidence } from './protocol'
import { createInterface } from 'node:readline'
import { claimThread } from './thread-owner'
import type { CheckoutOwners } from '../../ports/checkout-owners'
import type { Disposable } from '../../ports/disposable'

export function planEnvironment(home: string, token: string, source: NodeJS.ProcessEnv = process.env) {
  const names = /^(PATH|SystemRoot|WINDIR|COMSPEC|PATHEXT|TEMP|TMP|APPDATA|LOCALAPPDATA|USERPROFILE|LANG|LC_ALL)$/i
  return {
    ...Object.fromEntries(Object.entries(source).filter(([key]) => names.test(key))),
    CODEX_HOME: home,
    ACCESS_TOKEN: token
  }
}

const provider = 'openai_chatgpt_plan'
const fields = {
  name: 'ChatGPT plan',
  base_url: 'https://api.openai.com/v1',
  env_key: 'ACCESS_TOKEN',
  wire_api: 'responses',
  requires_openai_auth: false,
  supports_websockets: false,
  request_max_retries: 0,
  stream_max_retries: 0
}
const config = {
  model_provider: provider,
  'windows.sandbox': 'unelevated',
  'features.unified_exec': false,
  'features.shell_snapshot': false,
  'shell_environment_policy.exclude': ['ACCESS_TOKEN', 'OPENAI_API_KEY', 'CODEX_API_KEY'],
  ...Object.fromEntries(
    Object.entries(fields).map(([field, value]) => ['model_providers.' + provider + '.' + field, value])
  )
}
function serverArgs(approval: boolean) {
  return [
    'app-server',
    '--listen',
    'stdio://',
    ...Object.entries({ ...config, 'features.shell_tool': approval }).flatMap(([key, value]) => [
      '-c',
      key + '=' + JSON.stringify(value)
    ])
  ]
}

export interface Pipe {
  readonly exited: Promise<void>
  claim(thread: string): Promise<boolean>
  markWriter(cwd: string, thread: string): Promise<Disposable | undefined>
  send(line: string): void
  close(): void
  listen(line: (line: string) => void, end: () => void): void
}

export async function findBinary() {
  const directories = (process.env['PATH'] ?? '').split(';').filter(isAbsolute)
  const appData = process.env['APPDATA']
  if (appData)
    directories.unshift(
      join(
        appData,
        'npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin'
      )
    )
  for (const directory of directories) {
    const file = join(directory, 'codex.exe')
    if (
      await access(file).then(
        () => true,
        () => false
      )
    )
      return file
  }
  return undefined
}

// Die lokale Installation darf nur bei unveränderter Datei eine erfolgreiche Probe wiederverwenden.
export function localServer(
  platform: string,
  root: string,
  tools: 'approval' | 'workspace' = 'approval',
  owners?: CheckoutOwners
) {
  let cached: { key: string; evidence: Evidence } | undefined
  return async () => {
    if (platform !== 'win32' || process.arch !== 'x64') return { reason: 'incompatible' } as const
    const file = await findBinary()
    if (!file) return { reason: 'not-installed' } as const
    const env = planEnvironment(root, '')
    try {
      await mkdir(root, { recursive: true })
      const { stdout } = await promisify(execFile)(file, ['--version'], {
        env,
        cwd: root,
        windowsHide: true,
        timeout: 5000
      })
      const version = /^codex-cli (\d{1,5}\.\d{1,5}\.\d{1,5})$/.exec(stdout.trim())?.[1]
      if (!version) return { reason: 'incompatible' } as const
      if (!version.startsWith('0.') || Number(version.split('.')[1]) < 175)
        return { reason: 'incompatible', version } as const
      const key = await fileIdentity(file, version)
      const evidence =
        cached?.key === key ? cached.evidence : await probeProtocol(file, root, env).catch(() => 'blocked' as const)
      if (evidence === 'blocked' || (await fileIdentity(file, version)) !== key)
        return { reason: 'incompatible', version } as const
      cached = { key, evidence }
      const approval = version === qualified && evidence === 'approval'
      return {
        version,
        approval,
        verified: true,
        identity: key,
        workspace: approval && tools === 'workspace',
        connect: async (account: string, token: string) => {
          const home = join(root, 'threads', account)
          await mkdir(home, { recursive: true })
          if ((await fileIdentity(file, version)) !== key) return
          return connect(file, home, token, approval, account, owners)
        }
      }
    } catch {
      return { reason: 'failed' } as const
    }
  }
}
async function fileIdentity(file: string, version: string) {
  const info = await stat(file)
  return JSON.stringify([file, version, info.ino, info.size, info.mtimeMs, info.ctimeMs])
}

function connect(
  file: string,
  home: string,
  token: string,
  approval: boolean,
  account: string,
  owners?: CheckoutOwners
): Pipe {
  const child = spawn(file, serverArgs(approval), {
    cwd: home,
    env: planEnvironment(home, token),
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'ignore']
  })
  // Ein geschlossenes Rohr oder ein versandtes Signal bestätigt kein Prozessende.
  const exited = new Promise<void>((resolve) => {
    child.once('exit', () => resolve())
    child.once('close', () => {
      if (child.pid === undefined) resolve()
    })
  })
  return {
    exited,
    claim: (thread) => claimThread(home, thread, child.pid, exited),
    markWriter: async (cwd, thread) => owners?.mark(cwd, 'codex', account, thread, child.pid, exited),
    send(line) {
      child.stdin.write(line + '\n')
    },
    close() {
      child.stdin.end()
      child.kill()
    },
    listen(line, end) {
      child.once('error', end)
      child.once('close', end)
      child.stdin.on('error', end)
      child.stdout.on('error', end)
      createInterface({ input: child.stdout }).on('line', line).once('close', end)
    }
  }
}

import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import { isAbsolute, join } from 'node:path'
import { access, mkdir } from 'node:fs/promises'
import { createInterface } from 'node:readline'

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
  'features.shell_tool': false,
  'features.unified_exec': false,
  'features.shell_snapshot': false,
  'shell_environment_policy.exclude': ['ACCESS_TOKEN', 'OPENAI_API_KEY', 'CODEX_API_KEY'],
  ...Object.fromEntries(
    Object.entries(fields).map(([field, value]) => ['model_providers.' + provider + '.' + field, value])
  )
}
const args = [
  'app-server',
  '--listen',
  'stdio://',
  ...Object.entries(config).flatMap(([key, value]) => ['-c', key + '=' + JSON.stringify(value)])
]

export interface Pipe {
  send(line: string): void
  close(): void
  listen(line: (line: string) => void, end: () => void): void
}

async function findBinary() {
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

export function localServer(platform: string, root: string) {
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
      if (!/^codex-cli 0\.175\.0$/.test(stdout.trim())) return { reason: 'incompatible' } as const
      return {
        version: '0.175.0',
        connect: (account: string, token: string) => connect(file, join(root, 'threads', account), token)
      }
    } catch {
      return { reason: 'failed' } as const
    }
  }
}

async function connect(file: string, home: string, token: string): Promise<Pipe> {
  await mkdir(home, { recursive: true })
  const child = spawn(file, args, {
    cwd: home,
    env: planEnvironment(home, token),
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'ignore']
  })
  return {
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

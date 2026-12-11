import { spawn, type ChildProcess, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { join } from 'node:path'
import { parentPort, workerData } from 'node:worker_threads'
import { fileURLToPath } from 'node:url'
import { turnStopConfirmationMs } from '../../../shared/agent-provider'
import type { ClaudePrintOptions, ClaudePrintResult } from '../../ports/claude-cli'

// Nur Betriebssystem, eigene Anmeldung, Netz- und Zeichensatzkonfiguration.
const ENV_NAMES = new Set([
  'PATH',
  'HOME',
  'USER',
  'LOGNAME',
  'USERPROFILE',
  'HOMEDRIVE',
  'HOMEPATH',
  'USERNAME',
  'SYSTEMROOT',
  'WINDIR',
  'COMSPEC',
  'PATHEXT',
  'TEMP',
  'TMP',
  'TMPDIR',
  'APPDATA',
  'LOCALAPPDATA',
  'PROGRAMDATA',
  'PROGRAMFILES',
  'PROGRAMFILES(X86)',
  'PROGRAMW6432',
  'XDG_CONFIG_HOME',
  'XDG_DATA_HOME',
  'XDG_CACHE_HOME',
  'XDG_RUNTIME_DIR',
  'DBUS_SESSION_BUS_ADDRESS',
  'CLAUDE_CONFIG_DIR',
  'CLAUDE_CODE_GIT_BASH_PATH',
  'SSL_CERT_FILE',
  'SSL_CERT_DIR',
  'NODE_EXTRA_CA_CERTS',
  'HTTPS_PROXY',
  'HTTP_PROXY',
  'NO_PROXY',
  'ALL_PROXY',
  'LANG'
])

export function printEnvironment(base: Readonly<Record<string, string | undefined>>): NodeJS.ProcessEnv {
  return Object.fromEntries(
    Object.entries(base).filter(([name]) => ENV_NAMES.has(name.toUpperCase()) || /^LC_[A-Z_]+$/i.test(name))
  )
}

function killGroup(child: ChildProcess): boolean {
  if (child.pid === undefined) return false
  try {
    return process.kill(-child.pid, 'SIGKILL')
  } catch {
    child.kill('SIGKILL')
    return false
  }
}

function killWindowsTree(child: ChildProcess, systemRoot: string | undefined): Promise<boolean> {
  if (child.pid === undefined) return Promise.resolve(false)
  const pid = child.pid
  return new Promise((resolve) => {
    const stop = spawn(
      join(systemRoot || 'C:\\Windows', 'System32', 'taskkill.exe'),
      ['/pid', String(pid), '/T', '/F'],
      {
        windowsHide: true,
        stdio: 'ignore'
      }
    )
    function completed(success: boolean): void {
      if (!success) child.kill()
      resolve(success)
    }
    stop.once('error', () => completed(false))
    stop.once('exit', (code) => completed(code === 0))
    stop.unref()
  })
}

const STDERR_LIMIT = 8192
const POSIX_STOP_WAIT_MS = 1_800

export function runClaudePrint(
  file: string,
  args: readonly string[],
  environment: Readonly<Record<string, string | undefined>>,
  options: ClaudePrintOptions,
  stdout: (text: string) => void,
  windows = false
): Promise<ClaudePrintResult> {
  const { signal, cwd, stdin, deadline } = options
  if (signal.aborted) return Promise.resolve({ reason: 'canceled' })
  if (deadline <= Date.now()) return Promise.resolve({ reason: 'timeout' })
  const env = printEnvironment(environment)
  return new Promise((resolve) => {
    let child: ChildProcessWithoutNullStreams
    try {
      child = spawn(file, args, { cwd, env, windowsHide: true, detached: !windows, stdio: ['pipe', 'pipe', 'pipe'] })
    } catch {
      resolve({ reason: 'failed' })
      return
    }

    let stderr = ''
    let stopping: 'canceled' | 'timeout' | undefined
    let confirmedStop: Promise<boolean> | undefined
    let grace: NodeJS.Timeout | undefined
    let settled = false
    const finish = (result: ClaudePrintResult): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      clearTimeout(grace)
      signal.removeEventListener('abort', stop)
      resolve(result)
    }
    function terminate(reason: typeof stopping): void {
      if (stopping || settled) return
      stopping = reason
      confirmedStop = windows
        ? killWindowsTree(child, env['SystemRoot'] ?? env['SYSTEMROOT'])
        : Promise.resolve(killGroup(child))
      grace = setTimeout(
        () => {
          child.stdout.destroy()
          child.stderr.destroy()
          child.stdin.destroy()
          child.unref()
          finish({ reason: 'unclear' })
        },
        windows ? turnStopConfirmationMs : POSIX_STOP_WAIT_MS
      )
      grace.unref()
    }
    const stop = () => terminate('canceled')
    const timer = setTimeout(() => terminate('timeout'), Math.max(0, deadline - Date.now()))
    timer.unref()
    child.stdout.setEncoding('utf8').on('data', (text: string) => {
      if (!stopping && !settled) stdout(text)
    })
    child.stderr.setEncoding('utf8').on('data', (text: string) => {
      stderr = (stderr + text).slice(-STDERR_LIMIT)
    })
    child.once('error', (error: NodeJS.ErrnoException) =>
      finish({ reason: stopping ? 'unclear' : error.code === 'ENOENT' ? 'not-installed' : 'failed' })
    )
    child.once('close', (exitCode) => {
      if (stopping) {
        const reason = stopping
        void confirmedStop?.then((confirmed) => finish({ reason: confirmed ? reason : 'unclear' }))
      } else {
        finish(exitCode === null ? { reason: 'unclear' } : { exitCode, stderr })
      }
    })
    // Ein abgebrochener oder von der CLI verweigerter Start kann stdin vorzeitig schließen.
    child.stdin.on('error', () => undefined)
    signal.addEventListener('abort', stop, { once: true })
    if (signal.aborted) stop()
    else child.stdin.end(stdin, 'utf8')
  })
}

export interface WindowsPrint {
  kind: 'minimap.windows-print'
  file: string
  args: readonly string[]
  env: Record<string, string | undefined>
  options: Omit<ClaudePrintOptions, 'signal'>
}

export type WindowsPrintMessage = { kind: 'stdout'; text: string } | { kind: 'close'; result: ClaudePrintResult }

const port = parentPort
if (port && workerData?.kind === 'minimap.windows-print') {
  const input: WindowsPrint = workerData
  const stop = new AbortController()
  port.once('message', () => stop.abort())
  void runClaudePrint(
    input.file,
    input.args,
    input.env,
    { ...input.options, signal: stop.signal },
    (text) => port.postMessage({ kind: 'stdout', text } satisfies WindowsPrintMessage),
    true
  ).then((result) => {
    port.postMessage({ kind: 'close', result } satisfies WindowsPrintMessage)
    port.close()
  })
}

// Vitest startet die TypeScript-Datei, Electron Vite gibt den Bundle-Pfad.
export default fileURLToPath(import.meta.url)

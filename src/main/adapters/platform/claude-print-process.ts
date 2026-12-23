import { spawn, type ChildProcess, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { join } from 'node:path'
import { parentPort, workerData } from 'node:worker_threads'
import { fileURLToPath } from 'node:url'
import type { ClaudePrintOptions, ClaudePrintResult } from '../../ports/claude-cli'

// Nur Betriebssystem, eigene Anmeldung, Netz- und Zeichensatzkonfiguration. Dieselbe Liste steht im Aufrufkatalog
// (`CLAUDE_PRINT_ENVIRONMENT`, cli-aufrufe/02); hier eigen, weil der Windows-Worker diese Datei ohne Bündel lädt und
// keine Module von Minimap importiert. Ein Test hält beide gleich.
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
const WINDOWS_STOP_WAIT_MS = 4_000

/** Nach Abbruch, Prozessende oder EOF hält auch ein aufbewahrter Schreiber den Prozess nicht mehr fest. */
export function printInput(send: ((line: string | null) => void) | undefined, closed?: () => void) {
  function close() {
    if (!send) return
    send = undefined
    closed?.()
  }
  function write(line: string | null): boolean {
    if (!send) return false
    try {
      send(line)
      if (line === null) close()
      return true
    } catch {
      close()
      return false
    }
  }
  return { write, close }
}

function openInput(
  child: ChildProcessWithoutNullStreams,
  { stdin, onInput, beforeInput }: ClaudePrintOptions,
  denied: () => void,
  closed?: () => void
) {
  const stream = child.stdin
  const input = printInput((line) => {
    if (line === null) stream.end()
    else stream.write(line, 'utf8')
  }, closed)
  // Ein verweigerter Start kann stdin vorzeitig schließen.
  stream.on('error', input.close)
  stream.once('close', input.close)
  child.once('exit', input.close)
  function submit() {
    if (!stream.writable || !input.write(stdin)) return
    if (onInput) onInput(input.write)
    else input.write(null)
  }
  if (!beforeInput && !onInput) stream.end(stdin, 'utf8')
  else if (!beforeInput) child.once('spawn', submit)
  else
    child.once('spawn', () => {
      const exited = new Promise<void>((resolve) => child.once('exit', () => resolve()))
      void beforeInput(child.pid, exited).then((ok) => (ok ? submit() : denied()), denied)
    })
  return input.close
}

export function runClaudePrint(
  file: string,
  args: readonly string[],
  environment: Readonly<Record<string, string | undefined>>,
  options: ClaudePrintOptions,
  stdout: (text: string) => void,
  windows = false,
  inputClosed?: () => void
): Promise<ClaudePrintResult> {
  const { signal, cwd, deadline } = options
  if (signal.aborted) return Promise.resolve({ reason: 'canceled' })
  if (deadline <= Date.now()) return Promise.resolve({ reason: 'timeout' })
  // Die Variablen des MCP-Endpunkts nennt Minimap selbst (mcp-server/03); sie kommen nach dem Filter dazu.
  const env = { ...printEnvironment(environment), ...options.env }
  // Nur der verifizierte Turn liefert diese einmalige Zuordnung. Kein geerbter Client.
  if (options.inboxTurn) env['MINIMAP_INBOX_TURN'] = options.inboxTurn
  return new Promise((resolve) => {
    let child: ChildProcessWithoutNullStreams
    try {
      child = spawn(file, args, { cwd, env, windowsHide: true, detached: !windows, stdio: ['pipe', 'pipe', 'pipe'] })
    } catch {
      resolve({ reason: 'failed' })
      return
    }

    const closeInput = openInput(child, options, () => terminate('canceled'), inputClosed)
    let stderr = ''
    let stopping: 'canceled' | 'timeout' | undefined
    let confirmedStop: Promise<boolean> | undefined
    let grace: NodeJS.Timeout | undefined
    let settled = false
    const finish = (result: ClaudePrintResult): void => {
      if (settled) return
      settled = true
      closeInput()
      clearTimeout(timer)
      clearTimeout(grace)
      signal.removeEventListener('abort', stop)
      resolve(result)
    }
    function terminate(reason: typeof stopping): void {
      if (stopping || settled) return
      stopping = reason
      closeInput()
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
        windows ? WINDOWS_STOP_WAIT_MS : POSIX_STOP_WAIT_MS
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
    signal.addEventListener('abort', stop, { once: true })
    if (signal.aborted) stop()
  })
}

export interface WindowsPrint {
  kind: 'minimap.windows-print'
  file: string
  args: readonly string[]
  env: Record<string, string | undefined>
  options: Omit<ClaudePrintOptions, 'signal' | 'onInput' | 'beforeInput'>
  guarded: boolean
  interactive: boolean
}

export type WindowsPrintCommand = { line: string | null } | { allowed: boolean } | null
export type WindowsPrintMessage =
  | { kind: 'guard'; pid: number | undefined }
  | { kind: 'exited' }
  | { kind: 'stdout'; text: string }
  | { kind: 'close'; result: ClaudePrintResult }
  | { kind: 'ready' }
  | { kind: 'input-closed' }

const port = parentPort
if (port && workerData?.kind === 'minimap.windows-print') {
  const input: WindowsPrint = workerData
  const stop = new AbortController()
  let write: ((line: string | null) => boolean) | undefined
  let allow: ((allowed: boolean) => void) | undefined
  const options: ClaudePrintOptions = { ...input.options, signal: stop.signal }
  if (input.guarded)
    options.beforeInput = (pid, exited) =>
      new Promise((resolve) => {
        allow = resolve
        void exited.then(() => port.postMessage({ kind: 'exited' } satisfies WindowsPrintMessage))
        port.postMessage({ kind: 'guard', pid } satisfies WindowsPrintMessage)
      })
  if (input.interactive)
    options.onInput = (send) => {
      write = send
      port.postMessage({ kind: 'ready' } satisfies WindowsPrintMessage)
    }
  port.on('message', (message: WindowsPrintCommand) => {
    if (message === null) stop.abort()
    else if ('allowed' in message) allow?.(message.allowed)
    else write?.(message.line)
  })
  void runClaudePrint(
    input.file,
    input.args,
    input.env,
    options,
    (text) => port.postMessage({ kind: 'stdout', text } satisfies WindowsPrintMessage),
    true,
    input.interactive ? () => port.postMessage({ kind: 'input-closed' } satisfies WindowsPrintMessage) : undefined
  ).then((result) => {
    port.postMessage({ kind: 'close', result } satisfies WindowsPrintMessage)
    port.close()
  })
}

// Vitest startet die TypeScript-Datei, Electron Vite gibt den Bundle-Pfad.
export default fileURLToPath(import.meta.url)

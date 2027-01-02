/**
 * Der eine Läufer für Print-Turns der Agenten-CLIs (cli-aufrufe/47): `runPrint` startet ein Programm über Pipes und
 * beendet bei Abbruch und Zeitlimit den ganzen Prozessbaum. Umgebung und Eingabe gibt der Anbieter: Claude über
 * `runClaudePrint` seine Allowlist und stdin, Antigravity die ganze Umgebung und kein stdin.
 */
import { spawn, type ChildProcess, type ChildProcessByStdio } from 'node:child_process'
import { join } from 'node:path'
import type { Readable, Writable } from 'node:stream'
import { parentPort, workerData } from 'node:worker_threads'
import { fileURLToPath } from 'node:url'
import type { AgentCliResult } from '../../ports/agent-cli'
import type { ClaudePrintOptions } from '../../ports/claude-cli'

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

/** Beendet unter Unix die Prozessgruppe von `child`; es muss `detached` gestartet sein. */
export function killGroup(child: ChildProcess): boolean {
  if (child.pid === undefined) return false
  try {
    return process.kill(-child.pid, 'SIGKILL')
  } catch {
    child.kill('SIGKILL')
    return false
  }
}

/** Beendet unter Windows `child` samt allem, was es startete; nur solange `child` selbst noch läuft. */
export function killWindowsTree(child: ChildProcess, systemRoot: string | undefined): Promise<boolean> {
  // Nach dem Ende des Kindes kann seine PID einem fremden Prozess gehören.
  if (child.pid === undefined || child.exitCode !== null || child.signalCode !== null) return Promise.resolve(false)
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

const STDERR_LIMIT = 16 * 1024
const POSIX_STOP_WAIT_MS = 1_800
const WINDOWS_STOP_WAIT_MS = 4_000

type PrintChild = ChildProcessByStdio<Writable | null, Readable, Readable>

interface PrintOptions extends Pick<ClaudePrintOptions, 'cwd' | 'deadline' | 'signal' | 'onInput' | 'beforeInput'> {
  /** Die ganze Umgebung des Kindes; der Läufer ergänzt und filtert nichts. */
  env: NodeJS.ProcessEnv
  /** Ohne Angabe hat das Kind kein stdin; `onInput` und `beforeInput` gelten dann nicht. */
  stdin?: string
  windows: boolean
  inputClosed?: (() => void) | undefined
}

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
  child: PrintChild,
  { stdin, onInput, beforeInput, inputClosed }: PrintOptions,
  denied: () => void
): () => void {
  const stream = child.stdin
  if (!stream || stdin === undefined) return () => {}
  const input = printInput((line) => {
    if (line === null) stream.end()
    else stream.write(line, 'utf8')
  }, inputClosed)
  // Ein verweigerter Start kann stdin vorzeitig schließen.
  stream.on('error', input.close)
  stream.once('close', input.close)
  child.once('exit', input.close)
  const submit = (): void => {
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

function startChild(file: string, args: readonly string[], options: PrintOptions): PrintChild {
  const { cwd, env, windows, stdin } = options
  // Unter Unix eine eigene Gruppe, damit `killGroup` auch die Kinder des Kindes trifft.
  const common = { cwd, env, windowsHide: true, detached: !windows }
  return stdin === undefined
    ? spawn(file, args, { ...common, stdio: ['ignore', 'pipe', 'pipe'] })
    : spawn(file, args, { ...common, stdio: ['pipe', 'pipe', 'pipe'] })
}

/** Startet `file` und meldet genau ein Ende; ein nicht bestätigtes Ende nach Abbruch oder Zeitlimit ist `unclear`. */
export function runPrint(
  file: string,
  args: readonly string[],
  options: PrintOptions,
  stdout: (text: string) => void
): Promise<AgentCliResult> {
  const { signal, deadline, env, windows } = options
  if (signal.aborted) return Promise.resolve({ reason: 'canceled' })
  if (deadline !== 'none' && deadline <= Date.now()) return Promise.resolve({ reason: 'timeout' })
  return new Promise((resolve) => {
    let child: PrintChild
    try {
      child = startChild(file, args, options)
    } catch {
      resolve({ reason: 'failed' })
      return
    }

    const closeInput = openInput(child, options, () => terminate('canceled'))
    let stderr = ''
    let stopping: 'canceled' | 'timeout' | undefined
    let confirmedStop: Promise<boolean> | undefined
    let grace: NodeJS.Timeout | undefined
    let settled = false
    const finish = (result: AgentCliResult): void => {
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
          child.stdin?.destroy()
          child.unref()
          finish({ reason: 'unclear' })
        },
        windows ? WINDOWS_STOP_WAIT_MS : POSIX_STOP_WAIT_MS
      )
      grace.unref()
    }
    const stop = () => terminate('canceled')
    const timer =
      deadline === 'none' ? undefined : setTimeout(() => terminate('timeout'), Math.max(0, deadline - Date.now()))
    timer?.unref()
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

/** Claude: nur die Allowlist, dazu was Minimap selbst nennt. */
export function runClaudePrint(
  file: string,
  args: readonly string[],
  environment: Readonly<Record<string, string | undefined>>,
  options: ClaudePrintOptions,
  stdout: (text: string) => void,
  windows = false,
  inputClosed?: () => void
): Promise<AgentCliResult> {
  // Die Variablen des MCP-Endpunkts nennt Minimap selbst (mcp-server/03); sie kommen nach dem Filter dazu.
  const env = { ...printEnvironment(environment), ...options.env }
  // Nur der verifizierte Turn liefert diese einmalige Zuordnung. Kein geerbter Client.
  if (options.inboxTurn) env['MINIMAP_INBOX_TURN'] = options.inboxTurn
  return runPrint(file, args, { ...options, env, windows, inputClosed }, stdout)
}

export interface WindowsPrint {
  kind: 'minimap.windows-print'
  file: string
  args: readonly string[]
  env: Record<string, string | undefined>
  options: Omit<ClaudePrintOptions, 'signal' | 'onInput' | 'beforeInput' | 'mayStart'>
  guarded: boolean
  interactive: boolean
}

export type WindowsPrintCommand = { line: string | null } | { allowed: boolean } | null
export type WindowsPrintMessage =
  | { kind: 'guard'; pid: number | undefined }
  | { kind: 'exited' }
  | { kind: 'stdout'; text: string }
  | { kind: 'close'; result: AgentCliResult }
  | { kind: 'ready' }
  | { kind: 'input-closed' }

/** Den Auftrag gibt der Hauptprozess; ein anderer Worker, der diese Datei lädt, hat eine andere Art. */
const isPrint = (data: unknown): data is WindowsPrint =>
  typeof data === 'object' && data !== null && 'kind' in data && data.kind === 'minimap.windows-print'

const port = parentPort
if (port && isPrint(workerData)) {
  const input = workerData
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

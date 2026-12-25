import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { mkdir, stat } from 'node:fs/promises'
import { probeProtocol, qualified, type Evidence } from './protocol'
import { createInterface } from 'node:readline'
import { claimThread } from './thread-owner'
import { killGroup, killWindowsTree } from '../platform/claude-print-process'
import type { CheckoutOwners } from '../../ports/checkout-owners'
import type { Disposable } from '../../ports/disposable'
import type { SessionId } from '../../../shared/brands'
import type { CodexAgentApi, IssuedSessionServer } from '../../../shared/agent-api/session-server'
import { codexServerValues } from '../../../shared/cli-calls/codex'
import { stopReasonOf } from '../../../shared/cli-calls/types'
import { pathSupported } from '../../../shared/cli-calls/compose'
import type { CliCalls, PreparedCall } from '../../ports/agent-cli'

/** Die Session, für die ein App Server startet: Jede Session hat ihren eigenen Prozess (`runtime` je Gespräch). */
export interface ServerSession {
  cwd: string
  sessionId: SessionId
}

export interface Pipe {
  readonly exited: Promise<void>
  /** Der Server `minimap` für den Thread dieses App Servers, mit dem Token, das mit ihm endet. */
  readonly minimap?: Pick<IssuedSessionServer, 'server' | 'variables' | 'missing'>
  claim(thread: string): Promise<boolean>
  markWriter(cwd: string, thread: string): Promise<Disposable | undefined>
  send(line: string): void
  close(): void
  listen(line: (line: string) => void, end: () => void): void
}

/** Der Grund der Programmsuche als Grund der Prüfung; `unanswered` heißt, die Probe der Version lief nicht durch. */
export const SEARCH_REASONS = {
  'program-missing': 'not-installed',
  'program-incompatible': 'program-incompatible',
  unsupported: 'incompatible',
  unanswered: 'failed'
} as const

/** Datei und Version des Programms, oder warum es nicht taugt; ein zu altes nennt seine Version dazu. */
async function installed({ programs }: Calls) {
  const found = await programs.version('codex')
  if (!('reason' in found)) return found
  return { reason: SEARCH_REASONS[found.reason], ...(found.version && { version: found.version }) }
}

const failed = { reason: 'failed' } as const

/** Ob `work` in dieser Zeit fertig wird. Danach läuft es weiter. */
export async function settlesWithin(work: Promise<unknown>, ms: number): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined
  const late = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), ms)
  })
  return Promise.race([work.then(() => true), late]).finally(() => clearTimeout(timer))
}

/** Was der App Server vom Startdienst braucht (cli-aufrufe/52): den vorbereiteten Aufruf, Programm und Version. */
type Calls = Pick<CliCalls, 'prepare' | 'programs'>

interface ServerParts {
  tools?: 'approval' | 'workspace' | undefined
  owners?: CheckoutOwners | undefined
  /** Die Variablen des MCP-Endpunkts, bei jedem Start des Servers neu gefragt (mcp-server/03, Q9). */
  environment?: (() => Readonly<Record<string, string>>) | undefined
  /** Der Server `minimap` mit Token je Session für den App Server einer Session (agenten-zugriff/11). */
  agentApi?: Pick<CodexAgentApi, 'issue'> | undefined
}

// Die lokale Installation darf nur bei unveränderter Datei eine erfolgreiche Probe wiederverwenden.
export function localServer(
  platform: string,
  root: string,
  calls: Calls,
  { tools = 'approval', owners, environment, agentApi }: ServerParts = {}
) {
  let cached: { key: string; evidence: Evidence } | undefined
  return async () => {
    if (!pathSupported('codex.chat', platform + '-' + process.arch)) return { reason: 'incompatible' } as const
    try {
      const found = await installed(calls)
      if ('reason' in found) return found
      const { file, version } = found
      await mkdir(root, { recursive: true })
      const key = await fileIdentity(file, version)
      const evidence =
        cached?.key === key ? cached.evidence : await probeProtocol(calls, file, root).catch(() => 'blocked' as const)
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
        connect: async (account: string, token: string, session?: ServerSession) => {
          const home = join(root, 'threads', account)
          await mkdir(home, { recursive: true })
          const minimap = session && agentApi?.issue(session)
          // Auch in der Umgebung: Aus der Shell von Codex erreicht die CLI `minimap` die App mit demselben Token.
          const env = { ...minimap?.variables, CODEX_HOME: home, ACCESS_TOKEN: token }
          const prepared = async () => {
            const plan = await calls.prepare('codex.chat', {
              values: codexServerValues(approval),
              input: { kind: 'rpc-items', value: '' },
              env: { ...environment?.(), ...env }
            })
            if ('reason' in plan) return { reason: stopReasonOf(plan.reason) }
            // Es startet genau das geprüfte Programm, auch wenn die Vorbereitung dazwischen gewartet hat.
            const checked = plan.program === file && (await fileIdentity(file, version)) === key
            return checked ? plan : failed
          }
          const plan = await prepared().catch(() => failed)
          if ('reason' in plan) {
            // Ohne Prozess gilt auch sein Token nicht.
            minimap?.end()
            return plan
          }
          return connect({ plan, file, home, platform, ...(minimap && { minimap }) }, account, owners)
        }
      }
    } catch {
      return failed
    }
  }
}
async function fileIdentity(file: string, version: string) {
  const info = await stat(file)
  return JSON.stringify([file, version, info.ino, info.size, info.mtimeMs, info.ctimeMs])
}

/** Wirft der Start, endet das Token gleich mit. */
function started<T>(minimap: IssuedSessionServer | undefined, start: () => T): T {
  try {
    return start()
  } catch (error) {
    minimap?.end()
    throw error
  }
}

export interface ServerStart {
  plan: PreparedCall
  file: string
  home: string
  platform: string
  minimap?: IssuedSessionServer
}

/** Startet den vorbereiteten Aufruf des App Servers (`codex.chat`, `codex.turn`) mit stehenden Pipes. */
export function connect(
  { plan, file, home, platform, minimap }: ServerStart,
  account: string,
  owners: CheckoutOwners | undefined
): Pipe {
  const windows = platform === 'win32'
  const child = started(minimap, () =>
    spawn(file, [...plan.args], {
      cwd: home,
      env: plan.environment,
      windowsHide: true,
      // Unter Unix eine eigene Gruppe, damit `close` auch Befehle und MCP-Server des App Servers trifft.
      detached: !windows,
      stdio: ['pipe', 'pipe', 'ignore']
    })
  )
  // Ein geschlossenes Rohr oder ein versandtes Signal bestätigt kein Prozessende.
  const exited = new Promise<void>((resolve) => {
    child.once('exit', () => resolve())
    child.once('close', () => {
      if (child.pid === undefined) resolve()
    })
  })
  let closed = false
  // Das Token je Session gilt, solange der Prozess lebt (agenten-zugriff/11).
  if (minimap) void exited.then(() => minimap.end())
  return {
    exited,
    ...(minimap && { minimap }),
    claim: (thread) => claimThread(home, thread, child.pid, exited),
    markWriter: async (cwd, thread) => owners?.mark(cwd, 'codex', account, thread, child.pid, exited),
    send(line) {
      child.stdin.write(line + '\n')
    },
    close() {
      if (closed) return
      closed = true
      child.stdin.end()
      // Den ganzen Baum: Endet nur `codex`, laufen seine Befehle unter Windows weiter (gemessen mit 0.175.0).
      if (windows) void killWindowsTree(child, process.env['SystemRoot']).catch(() => child.kill())
      else if (child.exitCode === null && child.signalCode === null) killGroup(child)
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

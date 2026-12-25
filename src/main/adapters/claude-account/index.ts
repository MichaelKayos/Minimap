/**
 * Der Startdienst eines Kontos (mehrere-konten/04, ADR 0037): nennt der Vorbereitung jedes Aufrufs eines weiteren
 * Kontos seinen Konfigurationsordner als Protokollvariable `CLAUDE_CONFIG_DIR` (Eintrag `config-dir` im Katalog, ADR
 * 0045); `CliCalls.prepare` legt sie zuletzt über die Umgebung, gleich ob der Aufruf über Pipes, einmal oder in der PTY
 * läuft. Das erste Konto erbt die Umgebung unverändert (D12). Ein entferntes Konto startet nichts (`account-missing`)
 * und fällt nie auf das erste zurück.
 *
 * Welche Zugangsart ein Konto nutzt, ist gleich (D14). Vor dem Start halten nur ein doppeltes Konto und ein nicht
 * erreichbarer Ordner auf (mehrere-konten/08) und, ohne Nutzer, ein abgemeldetes. Minimap entfernt keine Variable und wählt kein anderes Konto.
 */
import { tmpdir } from 'node:os'
import { FIRST_ACCOUNT } from '../../../shared/accounts/account'
import { CLAUDE_AUTH_STATUS } from '../../../shared/cli-calls/claude-runs'
import { CONFIG_FOLDER_VARIABLE } from '../../../shared/cli-calls/config-folder'
import { refusalFailure } from '../../../shared/cli-calls/refusal'
import type { PerCall } from '../../../shared/cli-calls/types'
import { claudeLogin, type ClaudeLogin } from '../../../shared/claude/login'
import type { Failure } from '../../../shared/failure'
import { messages } from '../../../shared/i18n/current'
import { parsedJson } from '../../../shared/workflow/repo-config'
import type { AccountGate, AccountLogin, ClaudeAccounts, CliCalls, StartCheck } from '../../ports/agent-cli'
import { probeLogin } from '../claude-native/access'
import { accountLogin, folderAccountId } from './account-id'
export { accountPlatform } from './platform'

/**
 * So lange wartet ein Start auf `claude auth status`, danach startet er ohne die Antwort. Der Nutzer wartet nur kurz:
 * Für ihn hält sie höchstens ein doppeltes Konto auf.
 */
const ACCESS_LIMIT = { user: 3_000, unattended: 15_000 }

const missing = { reason: 'account-missing' } as const
const unreachable = { reason: 'account-unreachable' } as const

/** `undefined`, wenn der Aufruf scheitert oder zu lange dauert. */
async function limited<T>(work: Promise<T>, limit: number): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), limit)
  })
  try {
    return await Promise.race([work, late])
  } catch {
    return undefined
  } finally {
    clearTimeout(timer)
  }
}

/** Die Anmeldung in der Umgebung der Login-Shell; `undefined` ohne lesbare Antwort. */
async function shellLogin(calls: Pick<CliCalls, 'run'>, path: StartCheck['path'], cwd: string, limit: number) {
  const request = { values: CLAUDE_AUTH_STATUS, variablesOf: path }
  const result = await limited(calls.run('claude.sessions', request, { cwd, timing: 'auth' }), limit)
  return result && !('reason' in result) ? claudeLogin(parsedJson(result.stdout), result.exitCode) : undefined
}

/**
 * Womit der Ordner angemeldet ist, gelesen in der Umgebung eines Terminals. Ohne genanntes Konto kann ein Schlüssel der
 * Shell die Anmeldung überdecken (`undefined`); ob sie gewechselt hat, sagt erst die gefilterte Umgebung (Chat, Turns,
 * Kontingent).
 */
const ownLogin = (login: ClaudeLogin): AccountLogin | undefined =>
  login.state === 'signed-in' && !login.identity ? undefined : accountLogin(login)

export function accountCalls(calls: CliCalls, gate: AccountGate, id: string): CliCalls {
  /** Der Aufruf mit dem Ordner des Kontos: die eine Stelle für jeden Weg; ist es entfernt, startet nichts. */
  async function bound<T>(request: PerCall, call: (request: PerCall) => Promise<T>): Promise<T | typeof missing> {
    const account = gate.accessOf(id)
    if (!account) return missing
    if (account.inherited) return call(request)
    return call({ ...request, env: { ...request.env, [CONFIG_FOLDER_VARIABLE]: account.folder } })
  }
  /** Ein Ordner, der nicht antwortet, gilt nicht als unerreichbar: Der Start sagt dann selbst, was fehlt. */
  const isClosed = async () => !!gate.accessOf(id) && (await limited(gate.reachable(id), ACCESS_LIMIT.user)) === false
  /** Wie `bound` für alles, was in dem Konto arbeitet: In einem fehlenden Ordner begänne die CLI ein leeres Konto. */
  const opened = async <T>(request: PerCall, call: (request: PerCall) => Promise<T>) =>
    (await isClosed()) ? unreachable : bound(request, call)
  const admit = (login: AccountLogin | undefined) => gate.admit(id, login)
  const run: CliCalls['run'] = (path, given, options) => bound(given, (request) => calls.run(path, request, options))

  /** Die Anmeldung in der Umgebung des Starts, mit den Zusatzvariablen von `path`; `undefined`: nicht lesbar. */
  function readLogin({ path, cwd, unattended }: StartCheck) {
    return shellLogin({ run }, path, cwd, unattended ? ACCESS_LIMIT.unattended : ACCESS_LIMIT.user)
  }

  async function checkStart(start: StartCheck): Promise<Failure | undefined> {
    if (await isClosed()) return refusalFailure(unreachable.reason)
    // Nur ein Konto (`readable` ist dann `true`): Die Antwort änderte am Start des Nutzers nichts.
    if (!start.unattended && gate.readable(id) === true) return undefined
    const login = gate.accessOf(id) && (await readLogin(start))
    const stop = admit(login && ownLogin(login))
    if (stop) return refusalFailure(stop)
    return start.unattended && login?.state === 'signed-out'
      ? { kind: 'signed-out', message: messages().failures.common.signedOut }
      : undefined
  }

  return {
    ...calls,
    prepare: (path, given, cwd) => opened(given, (request) => calls.prepare(path, request, cwd)),
    start: (path, given, options, stdout) => opened(given, (request) => calls.start(path, request, options, stdout)),
    run,
    admit,
    accountIds() {
      const { folder = '', accountId } = gate.accessOf(id) ?? {}
      return { own: folderAccountId(id, folder), ...(accountId && { known: accountId }) }
    },
    checkStart,
    forAccount: (other) => accountCalls(calls, gate, other)
  }
}

/** So lange wartet der Kontozustand in den Einstellungen auf die Antwort der CLI. */
const STATE_LIMIT = 15_000

/** Die Anmeldung in der gefilterten Umgebung des Chats; ihre Kennung geht ins Register. */
async function chatLogin(calls: CliCalls, place: Parameters<typeof probeLogin>[1]) {
  const read = await probeLogin(calls, place)
  if (!('login' in read)) return undefined
  calls.admit?.(accountLogin(read.login))
  return read.login
}

/**
 * Ob der Ordner des Kontos angemeldet ist. Es zählt die gefilterte Umgebung des Chats, in die kein Schlüssel der Shell
 * gelangt. Das erste Konto erbt die Umgebung (D12): Meldet die CLI es dort angemeldet, etwa mit einem API-Schlüssel, ist
 * es angemeldet. Ebenso fragt sie, wenn die CLI nur über die Shell startet.
 */
async function signIn(calls: CliCalls, inherited: boolean) {
  const place = { cwd: tmpdir(), deadline: Date.now() + STATE_LIMIT, signal: AbortSignal.timeout(STATE_LIMIT) }
  const own = await chatLogin(calls, place)
  if (own && (own.state === 'signed-in' || !inherited)) return own.state
  const shell = await shellLogin(calls, 'claude.sessions', place.cwd, STATE_LIMIT)
  return shell && shell.state !== 'invalid' ? shell.state : own?.state
}

/**
 * Die Konten für den Zusammenbau. Ihr Register entsteht erst nach den Teilen der Plattform (`composeAccounts` bindet
 * es); bis dahin gibt es nur das erste Konto, etwa für die Prüfung des Autopiloten.
 */
export function claudeAccounts(): ClaudeAccounts {
  let bound: AccountGate | undefined
  const gate: AccountGate = {
    accessOf: (id) =>
      bound ? bound.accessOf(id) : id === FIRST_ACCOUNT.id ? { folder: '', inherited: true } : undefined,
    admit: (id, login) => (bound ? bound.admit(id, login) : id === FIRST_ACCOUNT.id ? undefined : 'account-missing'),
    readable: (id) => (bound ? bound.readable(id) : id === FIRST_ACCOUNT.id),
    reachable: async (id) => (bound ? bound.reachable(id) : true)
  }
  return {
    bind(register) {
      bound = register
    },
    calls: (calls, id) => accountCalls(calls, gate, id),
    readable: gate.readable,
    async signIn(calls, id) {
      const state = await signIn(accountCalls(calls, gate, id), !!gate.accessOf(id)?.inherited)
      return state === 'invalid' ? undefined : state
    },
    folderOf(id) {
      const account = gate.accessOf(id)
      return account?.inherited ? undefined : account?.folder
    }
  }
}

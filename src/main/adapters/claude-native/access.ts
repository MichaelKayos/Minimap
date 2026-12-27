import * as v from 'valibot'
import type { NativeConnection } from '../../../shared/sessions/native-provider'
import { accountId, type NativeReason } from '../../../shared/sessions/native-values'
import { parsedJson } from '../../../shared/workflow/repo-config'
import { FIRST_ACCOUNT } from '../../../shared/accounts/account'
import { claudeLogin, type ClaudeLogin } from '../../../shared/claude/login'
import { accountLogin, folderAccountId } from '../claude-account/account-id'
import { CLAUDE_AUTH_STATUS } from '../../../shared/cli-calls/claude-runs'
import type { AccountStop } from '../../../shared/cli-calls/types'
import type { AgentCliOptions, CliCalls } from '../../ports/agent-cli'
import type { ClaudeProcess } from '../../ports/claude-cli'
import { startPrint } from './request'

/** `claude -p` der Plattform. */
export type Print = NonNullable<ClaudeProcess['printClaude']>
/** Der Startdienst: die Anmeldung (`claude.probe`, cli-aufrufe/03), Version und Hilfe aus seiner Programmsuche (49). */
export type Probes = Pick<CliCalls, 'start' | 'programs'> &
  Partial<Pick<CliCalls, 'overrides' | 'admit' | 'accountIds'>>
// Der Startdienst startet `claude -p` nur direkt aufgelöst in einer gefilterten Umgebung.
// --bare würde die Anmeldung des Nutzers abschalten und einen API-Schlüssel verlangen.
// Mit `--setting-sources ''` lädt Claude Code 2.1.353 keine CLAUDE.md, Skills, Plugins oder Hooks des Nutzers (Messung
// in `.scratch/agenten-zugriff/research/codex-messung/ergebnis.md`). Proben und Anmeldung laufen mit `--safe-mode`,
// wenn `cli-calls.json` ihn setzt (Q29); ihr Aufruf steht im Aufrufkatalog (`shared/cli-calls/claude-runs.ts`).
function unavailable(reason: NativeReason): NativeConnection {
  if (reason === 'not-installed') return { state: 'missing', subscription: false, reason }
  if (reason === 'incompatible' || reason === 'unsupported')
    return { state: 'incompatible', subscription: false, reason }
  if (reason === 'signed-out') return { state: 'sign-in-required', subscription: false, reason }
  return { state: 'unavailable', subscription: false, reason }
}

const OUTPUT_LIMIT = 16 * 1024
/** So lange wartet ein Start höchstens auf die Anmeldung; danach läuft er ohne die Antwort (D14). */
const LOGIN_LIMIT = 10_000
/** Diese Gründe sagen nichts über die Anmeldung; der Start setzt den richtigen Ordner und läuft trotzdem (D14). */
const UNREADABLE = ['timeout', 'failed', 'unclear', 'incompatible', 'invalid-result'] satisfies NativeReason[]
const isUnreadable = (reason: NativeReason) => UNREADABLE.some((known) => known === reason)

/**
 * Die Anmeldung in der gefilterten Umgebung des Chats und der Turns: Ein Schlüssel aus der Shell gelangt nicht hinein,
 * es zählt der Ordner des Kontos. Auch bei geteilten Blöcken bestätigt ein abgeschnittener JSON-Präfix nichts.
 */
export async function probeLogin(
  print: Pick<CliCalls, 'start'>,
  options: AgentCliOptions
): Promise<{ login: ClaudeLogin } | { reason: NativeReason }> {
  const probe = { path: 'claude.probe', request: { values: CLAUDE_AUTH_STATUS } }
  let stdout = ''
  const deadline = Math.min(options.deadline, Date.now() + LOGIN_LIMIT)
  const result = await startPrint(print, probe, { ...options, deadline }, (part) => {
    stdout += part.slice(0, OUTPUT_LIMIT + 1 - stdout.length)
  }).catch(() => ({ reason: 'failed' }) as const)
  if ('reason' in result) return result
  if (result.exitCode !== 0 && !stdout.trim()) return { reason: 'incompatible' }
  if (stdout.length > OUTPUT_LIMIT) return { reason: 'invalid-result' }
  const login = claudeLogin(parsedJson(stdout), result.exitCode)
  return login.state === 'invalid' ? { reason: 'invalid-result' } : { login }
}

/**
 * Warum ein Lauf nicht starten darf, mit der Anmeldung aus derselben Umgebung (mehrere-konten/04, D14): abgemeldet,
 * entfernt oder doppelt eingetragen. `undefined`: Er darf, auch wenn die Anmeldung nicht lesbar ist; fehlt etwa das
 * Programm, sagt es der Start selbst.
 */
export async function loginStop(
  print: Pick<CliCalls, 'start'> & Partial<Pick<CliCalls, 'admit'>>,
  options: AgentCliOptions
): Promise<AccountStop | 'signed-out' | 'canceled' | undefined> {
  const read = await probeLogin(print, options)
  if (options.signal.aborted) return 'canceled'
  const login = 'login' in read ? read.login : undefined
  return print.admit?.(login && accountLogin(login)) ?? (login?.state === 'signed-out' ? 'signed-out' : undefined)
}

/**
 * Die Verbindung des Chats. Nennt die CLI kein Konto, gilt die Kennung des Ordners.
 *
 * @param start - vor einem Start: Das Register nimmt die Anmeldung auf und kann ablehnen. `accountId` ist die Kennung,
 *   an die der Chat gebunden ist. Ist die Anmeldung nicht lesbar, gilt die zuletzt gelesene Kennung, ohne sie
 *   die des Chats; ein neuer Chat bekommt dann keine, denn eine falsche ließe ihn später nicht weiterlaufen.
 */
export async function checkAccess(
  print: Probes | undefined,
  available: () => Promise<boolean>,
  signal: AbortSignal,
  cwd?: string,
  start?: { accountId: string }
): Promise<NativeConnection> {
  if (!print) return unavailable('not-installed')
  const ids = print.accountIds?.() ?? { own: folderAccountId(FIRST_ACCOUNT.id, '') }
  const ready = (id: string, subscription: boolean): NativeConnection => ({
    state: 'ready',
    subscription,
    accountId: v.parse(accountId, id)
  })
  try {
    if (!(await available())) return unavailable('permission-required')
    const read = await probeLogin(print, { cwd, deadline: Date.now() + LOGIN_LIMIT, signal })
    const login = 'login' in read ? read.login : undefined
    const stop = start && print.admit?.(login && accountLogin(login))
    if (stop) return unavailable(stop)
    if ('login' in read) {
      if (read.login.state !== 'signed-in') return unavailable('signed-out')
      return ready(accountLogin(read.login)?.accountId ?? ids.own, read.login.subscription)
    }
    if (!isUnreadable(read.reason)) return unavailable(read.reason)
    const known = ids.known ?? start?.accountId
    return known ? ready(known, false) : unavailable(read.reason)
  } catch {
    return unavailable('unavailable')
  }
}

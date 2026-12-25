import { tmpdir } from 'node:os'
import type { AccountQuota } from '../../ports/account-quota'
import type { CliCalls, Readable } from '../../ports/agent-cli'
import { parsedJson } from '../../../shared/workflow/repo-config'
import { accountLogin } from '../claude-account/account-id'
import { probeLogin } from '../claude-native/access'
import { startPrint } from '../claude-native/request'
import { claudeWindows } from './parse'

// Steueranfrage des Agent SDK. Keine Nutzernachricht und keine Sessiondatei.
const request =
  JSON.stringify({
    type: 'control_request',
    request_id: 'quota',
    request: { subtype: 'get_usage', skip_behaviors: true }
  }) + '\n'
/** Über den Startdienst (`claude.quota`, cli-aufrufe/03): isoliert, ohne MCP-Server und ohne Sessiondatei. */
export async function claudeQuota(calls: CliCalls, signal: AbortSignal) {
  if (!calls.pipes) return []
  let output = ''
  const result = await startPrint(
    calls,
    { path: 'claude.quota', request: { values: {}, input: { kind: 'stream-json', value: request } } },
    { cwd: tmpdir(), signal, deadline: Date.now() + 14000 },
    (chunk) => {
      if (output.length < 262144) output += chunk
    }
  )
  if ('reason' in result || result.exitCode !== 0 || output.length > 262144) return []
  return output.split('\n').flatMap((line) => claudeWindows(parsedJson(line)))
}

/**
 * Die Quelle eines Kontos (mehrere-konten/09); `calls` gehört zu ihm, `readable` fragt jedes Lesen neu. Gibt es mehrere
 * Konten, liest zuerst `claude auth status` im selben Ordner, ob dieselbe Anmeldung schon bei einem anderen zählt. Ein
 * Zugang ohne Abo, etwa über die API, hat keine Fenster; das ist kein Fehler.
 */
export function claudeAccountQuota(id: string, calls: CliCalls, readable: () => Readable): AccountQuota {
  async function readLogin(signal: AbortSignal) {
    const read = await probeLogin(calls, { cwd: tmpdir(), deadline: Date.now() + 10_000, signal })
    return 'login' in read
      ? { signedIn: read.login.state === 'signed-in', account: accountLogin(read.login) }
      : undefined
  }
  async function mayRead(allowed: Exclude<Readable, boolean>, signal: AbortSignal) {
    const login = await readLogin(signal)
    return !!login?.account && allowed(login.account) && login.signedIn
  }
  return {
    id,
    async read(signal) {
      const allowed = readable()
      if (!calls.pipes || !allowed) return []
      if (allowed !== true) return (await mayRead(allowed, signal)) ? claudeQuota(calls, signal) : []
      const windows = await claudeQuota(calls, signal)
      // Bei nur einem Konto fragt vorher niemand nach der Anmeldung. Ohne Fenster kann das Abo durch einen API-Zugang
      // ersetzt sein; dann gilt ein gemerktes Limit nicht mehr (D14).
      if (!windows.length && !signal.aborted && calls.accountIds?.().known)
        calls.admit?.((await readLogin(signal))?.account)
      return windows
    }
  }
}

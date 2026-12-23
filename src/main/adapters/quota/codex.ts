import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import type { QuotaWindow } from '../../../shared/provider-quota'
import { parsedJson } from '../../../shared/workflow/repo-config'
import { codexWindows } from './parse'
import { launchEnvironment } from '../../../shared/cli-calls/environment'
import type { CallPlan, CliCallReason, PathOverrides } from '../../../shared/cli-calls/types'
import type { Refused } from '../../../shared/file-problem'
import { codexCall } from '../codex/call'
import type { PlatformId } from '../../ports/host-platform'

// Das CLI-Konto bleibt bei der CLI. Kein Zugriff auf auth.json und kein thread/start.
const requests = [
  { id: 1, method: 'initialize', params: { clientInfo: { name: 'Minimap', version: '1' } } },
  { method: 'initialized' },
  { id: 2, method: 'account/rateLimits/read', params: {} }
]
  .map((message) => JSON.stringify(message) + '\n')
  .join('')

/** Der Aufruf aus dem Katalog (`codex.quota`): erbt die ganze Umgebung, die Anfragen gehen auf stdin. */
export function codexQuota(
  file: string,
  signal: AbortSignal,
  system: PlatformId,
  overrides: PathOverrides = {}
): Promise<QuotaWindow[]> {
  const input = { kind: 'rpc-items', value: requests } as const
  const plan = codexCall('codex.quota', file, { values: {}, input, overrides }, system)
  return plan instanceof Promise ? plan.then((ready) => read(file, ready, signal)) : read(file, plan, signal)
}

function read(file: string, plan: CallPlan | Refused<CliCallReason>, signal: AbortSignal): Promise<QuotaWindow[]> {
  if ('reason' in plan) return Promise.resolve([])
  // Ohne eigene Variablen bleibt es beim Erben wie bisher, ohne Kopie der Umgebung.
  const env = Object.keys(plan.env).length ? { env: launchEnvironment(plan, process.env) } : {}
  return new Promise((resolve) => {
    const child = spawn(file, [...plan.args], {
      cwd: tmpdir(),
      ...env,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'ignore']
    })
    let finished = false
    function finish(windows: QuotaWindow[] = []) {
      if (finished) return
      finished = true
      signal.removeEventListener('abort', cancel)
      resolve(windows)
      child.stdin.end()
      child.kill()
    }
    const cancel = () => finish()
    child.once('error', cancel)
    child.once('close', cancel)
    child.stdin.on('error', cancel)
    child.stdout.on('error', cancel)
    if (signal.aborted) return cancel()
    signal.addEventListener('abort', cancel, { once: true })
    let buffer = ''
    let size = 0
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (chunk: string) => {
      size += chunk.length
      if (size > 524288) return cancel()
      const lines = (buffer + chunk).split('\n')
      buffer = lines.pop() ?? ''
      for (const line of lines) {
        const result = codexWindows(parsedJson(line))
        if (result) return finish(result)
      }
    })
    child.stdin.write(plan.stdin)
  })
}

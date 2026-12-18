import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import type { QuotaWindow } from '../../../shared/provider-quota'
import { parsedJson } from '../../../shared/workflow/repo-config'
import { codexWindows } from './parse'

// Das CLI-Konto bleibt bei der CLI. Kein Zugriff auf auth.json und kein thread/start.
const requests = [
  { id: 1, method: 'initialize', params: { clientInfo: { name: 'Minimap', version: '1' } } },
  { method: 'initialized' },
  { id: 2, method: 'account/rateLimits/read', params: {} }
]
  .map((message) => JSON.stringify(message) + '\n')
  .join('')

export function codexQuota(file: string, signal: AbortSignal): Promise<QuotaWindow[]> {
  return new Promise((resolve) => {
    const child = spawn(file, ['app-server', '--listen', 'stdio://'], {
      cwd: tmpdir(),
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
    child.stdin.write(requests)
  })
}

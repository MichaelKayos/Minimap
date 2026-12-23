import { tmpdir } from 'node:os'
import type { CliCalls } from '../../ports/agent-cli'
import { parsedJson } from '../../../shared/workflow/repo-config'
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

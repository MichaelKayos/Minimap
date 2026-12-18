import { tmpdir } from 'node:os'
import type { ClaudeProcess } from '../../ports/claude-cli'
import { parsedJson } from '../../../shared/workflow/repo-config'
import { isolated } from '../claude-native/access'
import { claudeWindows } from './parse'

// Steueranfrage des Agent SDK. Keine Nutzernachricht und keine Sessiondatei.
const request =
  JSON.stringify({
    type: 'control_request',
    request_id: 'quota',
    request: { subtype: 'get_usage', skip_behaviors: true }
  }) + '\n'
export async function claudeQuota(platform: Pick<ClaudeProcess, 'printClaude'>, signal: AbortSignal) {
  if (!platform.printClaude) return []
  let output = ''
  const result = await platform.printClaude(
    [
      ...isolated,
      '-p',
      '--no-session-persistence',
      '--verbose',
      '--input-format',
      'stream-json',
      '--output-format',
      'stream-json'
    ],
    { cwd: tmpdir(), stdin: request, signal, deadline: Date.now() + 14000 },
    (chunk) => {
      if (output.length < 262144) output += chunk
    }
  )
  if ('reason' in result || result.exitCode !== 0 || output.length > 262144) return []
  return output.split('\n').flatMap((line) => claudeWindows(parsedJson(line)))
}

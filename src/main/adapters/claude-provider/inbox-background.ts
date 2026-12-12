import { announcedCopy, attachIdFrom, backgroundedAttachId } from '../../../shared/claude/claude-cli'
import type { InboxBackgroundControl, InboxBackgroundResult } from '../../ports/agent-provider'
import type { ClaudeProcess } from '../../ports/claude-cli'
import { claudePrintAuth } from './turns'
import type { ClaudeTurnSettings } from './turn-settings'

type Print = NonNullable<ClaudeProcess['printClaude']>
export function createInboxBackground(print: Print, policy: ClaudeTurnSettings): InboxBackgroundControl {
  async function run(
    args: string[],
    cwd: string,
    guard?: () => Promise<boolean>
  ): Promise<InboxBackgroundResult<string>> {
    if (!(await policy.available().catch(() => false))) return { reason: 'unavailable' }
    const options = { cwd, stdin: '', deadline: Date.now() + 15_000, signal: new AbortController().signal }
    try {
      if (guard && !(await guard())) return { reason: 'failed' }
      let output = ''
      const result = await print(args, options, (text) => {
        output = (output + text).slice(-16_384)
      })
      if ('reason' in result) {
        return result.reason === 'unsupported' || result.reason === 'not-installed'
          ? { reason: 'unavailable' }
          : { reason: 'unclear' }
      }
      return result.exitCode === 0 ? { value: output + '\n' + result.stderr } : { reason: 'failed' }
    } catch {
      return { reason: 'unclear' }
    }
  }

  return {
    async stop(attachId, cwd) {
      if (!attachIdFrom(attachId)) return { reason: 'failed' }
      const result = await run(['stop', attachId], cwd)
      return 'value' in result ? { value: true } : result
    },
    async resume(sessionId, stoppedId, cwd, answer, stillStopped) {
      if (
        !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(sessionId) ||
        !answer.trim() ||
        answer.includes('\0') ||
        Buffer.byteLength(answer) > 32_000
      ) {
        return { reason: 'failed' }
      }
      if (!(await policy.available().catch(() => false))) return { reason: 'unavailable' }
      const auth = await claudePrintAuth(print, {
        cwd,
        stdin: '',
        deadline: Date.now() + 10_000,
        signal: new AbortController().signal
      }).catch(() => 'failed' as const)
      if (auth !== 'signed-in') return { reason: 'unavailable' }
      // Zusätzliche Flags verzweigen die Unterhaltung. Die gespeicherten Optionen müssen vor dem Senden feststehen.
      const result = await run(
        ['--bg', '--resume', sessionId, '--', answer],
        cwd,
        async () =>
          (await stillStopped()) && (await policy.savedBackgroundOptions?.(stoppedId, sessionId, cwd)) === true
      )
      if ('reason' in result) return result
      const attachId = backgroundedAttachId(result.value)
      return attachId ? { value: { attachId, copy: announcedCopy(result.value) === attachId } } : { reason: 'unclear' }
    }
  }
}

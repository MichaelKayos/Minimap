import { announcedCopy, attachIdFrom, backgroundedAttachId } from '../../../shared/claude/claude-cli'
import { respawnModes } from '../../../shared/cli-calls/claude-runs'
import { isCliCallStop, type CallRequest } from '../../../shared/cli-calls/types'
import { backgroundReply } from '../../../shared/prompts/encode/terminal'
import type { BackgroundTurnControl, BackgroundTurnResult } from '../../ports/agent-provider'
import type { CliCalls } from '../../ports/agent-cli'
import { startPrint } from '../claude-native/request'
import { claudePrintAuth } from './turns'
import type { ClaudeTurnSettings } from './turn-settings'

/** Über `claude -p` wie die Turns (`claude.background-answer`): Anhalten und Fortsetzen mit der Antwort. */
export function createBackgroundTurns(
  calls: Pick<CliCalls, 'start' | 'profile'>,
  policy: ClaudeTurnSettings
): BackgroundTurnControl {
  async function run(
    request: CallRequest,
    cwd: string,
    guard?: () => Promise<boolean>
  ): Promise<BackgroundTurnResult<string>> {
    if (!(await policy.available().catch(() => false))) return { reason: 'unavailable' }
    const options = { cwd, deadline: Date.now() + 15_000, signal: new AbortController().signal }
    try {
      if (guard && !(await guard())) return { reason: 'failed' }
      let output = ''
      const result = await startPrint(calls, { path: 'claude.background-answer', request }, options, (text) => {
        output = (output + text).slice(-16_384)
      })
      if ('reason' in result) {
        // Ein Grund des Startdiensts: Es lief nichts, wie ohne CLI (cli-aufrufe/08).
        return result.reason === 'unsupported' || result.reason === 'not-installed' || isCliCallStop(result.reason)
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
      const result = await run({ values: { stop: { value: [attachId] } }, input: { kind: 'argument', value: '' } }, cwd)
      return 'value' in result ? { value: true } : result
    },
    async resume(sessionId, stoppedId, cwd, answer, stillStopped) {
      // Der Schutzsatz (Kodierer `terminal`, cli-aufrufe/20): Steuerzeichen entfernt, Einzelwortschutz; über
      // 32 000 Bytes `too-large` wie der Agenten-Turn (Q25), ohne Text gibt es nichts zu antworten.
      const reply = backgroundReply(answer)
      if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(sessionId)) return { reason: 'failed' }
      if ('reason' in reply) return { reason: reply.reason === 'too-large' ? 'too-large' : 'failed' }
      if (!(await policy.available().catch(() => false))) return { reason: 'unavailable' }
      const auth = await claudePrintAuth(calls, {
        cwd,
        deadline: Date.now() + 10_000,
        signal: new AbortController().signal
      }).catch(() => 'failed' as const)
      if (auth !== 'signed-in') return { reason: 'unavailable' }
      // Zusätzliche Flags verzweigen die Unterhaltung. Die gespeicherten Optionen müssen vor dem Senden feststehen,
      // der Modus geprüft gegen den wirksamen Aufruf mit den gespeicherten Abweichungen (cli-aufrufe/29, Q28).
      const modes = respawnModes((path, chosen) => calls.profile(path, chosen))
      const result = await run(
        {
          values: { background: 'present', resume: { value: sessionId } },
          input: { kind: 'argument', value: reply.value }
        },
        cwd,
        async () =>
          (await stillStopped()) && (await policy.savedBackgroundOptions?.(stoppedId, sessionId, cwd, modes)) === true
      )
      if ('reason' in result) return result
      const attachId = backgroundedAttachId(result.value)
      return attachId ? { value: { attachId, copy: announcedCopy(result.value) === attachId } } : { reason: 'unclear' }
    }
  }
}

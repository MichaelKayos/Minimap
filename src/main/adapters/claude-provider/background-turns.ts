/**
 * Anhalten und Fortsetzen einer Hintergrund-Session mit einer Antwort (`claude.background-answer`), über `claude -p` wie
 * die Turns. Die Antwort geht ohne eigene Schalter hinaus: Zusätzliche verzweigten die Unterhaltung, und die Session
 * behält so ihre gespeicherten Optionen (Modell, Name, Modus, MCP-Datei).
 *
 * Die Frist eines Aufrufs beginnt erst nach der Prüfung davor, die auf einem ausgelasteten Rechner allein 15 s braucht
 * (agent-inbox/62). Ein Fortsetzen über der Frist läuft weiter: Seine Nachricht kann schon angekommen sein. Das Ergebnis
 * heißt dann `unclear`; ob sie ankam, sieht der Aufrufer im Verlauf der Session nach.
 */
import { setTimeout as pause } from 'node:timers/promises'
import { announcedCopy, attachIdFrom, backgroundedAttachId } from '../../../shared/claude/claude-cli'
import { isCallRefusal, type PerCall, type SessionRefusal } from '../../../shared/cli-calls/types'
import type { Refused } from '../../../shared/file-problem'
import { backgroundReply } from '../../../shared/prompts/encode/terminal'
import type { BackgroundTurnControl, BackgroundTurnResult } from '../../ports/agent-provider'
import type { CliCalls } from '../../ports/agent-cli'
import { loginStop } from '../claude-native/access'
import { startPrint, type NativePrintResult } from '../claude-native/request'
import type { BackgroundJob } from './background-options'
import type { ClaudeDefaultsOf, ClaudeTurnSettings } from './turn-settings'

/** So lange wartet Minimap auf einen Aufruf; gemessen sind bis 6 s, auf einem ausgelasteten Rechner mehr. */
const CALL_LIMIT_MS = 60_000
/** Ein Fortsetzen beendet Minimap nicht; der Läufer verlangt trotzdem ein Ende. */
const LEFT_RUNNING_MS = 24 * 60 * 60_000
/** Claude schreibt den Datensatz gerade: So oft liest Minimap ihn. */
const READ_ATTEMPTS = 3
const READ_PAUSE_MS = 200

/** Das Ergebnis oder nach `CALL_LIMIT_MS` `timeout`; der Prozess läuft dann weiter. */
async function withinLimit(running: Promise<NativePrintResult>): Promise<NativePrintResult> {
  let timer: NodeJS.Timeout | undefined
  const limit = new Promise<NativePrintResult>((resolve) => {
    timer = setTimeout(() => resolve({ reason: 'timeout' }), CALL_LIMIT_MS)
  })
  try {
    return await Promise.race([running, limit])
  } finally {
    clearTimeout(timer)
  }
}

export function createBackgroundTurns(
  calls: Pick<CliCalls, 'start'> & Partial<Pick<CliCalls, 'admit'>>,
  policy: ClaudeTurnSettings,
  defaults?: ClaudeDefaultsOf
): BackgroundTurnControl {
  async function run(request: PerCall, cwd: string, leave = false): Promise<BackgroundTurnResult<string>> {
    let output = ''
    const deadline = Date.now() + (leave ? LEFT_RUNNING_MS : CALL_LIMIT_MS)
    const options = { cwd, deadline, signal: new AbortController().signal }
    try {
      const running = startPrint(calls, { path: 'claude.background-answer', request }, options, (text) => {
        output = (output + text).slice(-16_384)
      })
      const result = await (leave ? withinLimit(running) : running)
      if ('reason' in result) {
        // Ein Grund des Startdiensts: Es lief nichts, wie ohne CLI (cli-aufrufe/08, 53).
        if (isCallRefusal(result.reason)) return { reason: result.reason }
        return { reason: result.reason === 'unsupported' ? 'unavailable' : 'unclear' }
      }
      return result.exitCode === 0 ? { value: output + '\n' + result.stderr } : { reason: 'failed' }
    } catch {
      return { reason: 'unclear' }
    }
  }
  const available = () => policy.available().catch(() => false)

  /** Der Datensatz der Session; steht darin gerade nichts Lesbares, liest er noch einmal. */
  async function savedOptions(job: BackgroundJob): Promise<{ value: { stopped: boolean } } | Refused<SessionRefusal>> {
    for (let left = READ_ATTEMPTS; ;) {
      const saved = (await policy.savedBackgroundOptions?.(job, defaults)) ?? {
        reason: 'session-options-unreadable' as const
      }
      if (!('reason' in saved) || saved.reason !== 'session-options-unreadable' || --left === 0) return saved
      await pause(READ_PAUSE_MS)
    }
  }

  return {
    async resumable(sessionId, attachId, cwd) {
      // Verwaltete Einstellungen sperren auch das Fortsetzen: Dann gar nicht erst anhalten.
      if (!(await available())) return { reason: 'path-unsupported' }
      const saved = await savedOptions({ attachId, sessionId, cwd })
      return 'reason' in saved ? saved : { value: true }
    },
    async stop(attachId, cwd) {
      if (!attachIdFrom(attachId)) return { reason: 'failed' }
      if (!(await available())) return { reason: 'unavailable' }
      const result = await run({ values: { stop: { value: [attachId] } }, input: { kind: 'argument', value: '' } }, cwd)
      return 'value' in result ? { value: true } : result
    },
    async resume(sessionId, stoppedId, cwd, answer, stillStopped) {
      // Der Schutzsatz (Kodierer `terminal`, cli-aufrufe/20): Steuerzeichen entfernt, Einzelwortschutz; über
      // 32 000 Bytes `too-large` wie der Agenten-Turn (Q25), ohne Text gibt es nichts zu antworten.
      const reply = backgroundReply(answer)
      if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(sessionId)) return { reason: 'failed' }
      if ('reason' in reply) return { reason: reply.reason === 'too-large' ? 'too-large' : 'failed' }
      if (!(await available())) return { reason: 'unavailable' }
      const options = { cwd, deadline: Date.now() + 10_000, signal: new AbortController().signal }
      const stop = await loginStop(calls, options)
      if (stop) return { reason: isCallRefusal(stop) ? stop : 'unavailable' }
      const saved = await savedOptions({ attachId: stoppedId, sessionId, cwd })
      if ('reason' in saved) return saved
      if (!saved.value.stopped || !(await stillStopped().catch(() => false))) return { reason: 'failed' }
      const result = await run(
        {
          values: { background: 'present', resume: { value: sessionId } },
          input: { kind: 'argument', value: reply.value }
        },
        cwd,
        true
      )
      if ('reason' in result) return result
      const attachId = backgroundedAttachId(result.value)
      return attachId ? { value: { attachId, copy: announcedCopy(result.value) === attachId } } : { reason: 'unclear' }
    }
  }
}

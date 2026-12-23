import { describe, expect, it, vi } from 'vitest'
import {
  geminiTurns,
  type GeminiPrintOptions,
  type GeminiPrintOutput,
  type GeminiPrintRunner
} from '@src/main/adapters/gemini-provider/turns'
import type { ProviderAuthStatus, TurnEvent, TurnInput } from '@src/shared/agent-provider'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'
import { launchCliCalls } from '@tests/fakes/cli-calls'

const cwd = absolutePath('/Users/dev/Projekte/App')
const requestedSession = sid('11111111-1111-4111-8111-111111111111')
const generatedSession = sid('22222222-2222-4222-8222-222222222222')

function turnInput(overrides: Partial<TurnInput> = {}): TurnInput {
  return {
    cwd,
    threadId: 'thread-1',
    agentId: 'reviewer',
    deliveryId: 'delivery-1',
    runId: 'run-1',
    session: { kind: 'new', id: requestedSession },
    prompt: 'Prüfe die Änderungen.',
    capabilityProfile: 'read-only',
    deadline: Date.now() + 60_000,
    ...overrides
  }
}

async function collect(iterable: AsyncIterable<TurnEvent>): Promise<TurnEvent[]> {
  const events: TurnEvent[] = []
  for await (const event of iterable) events.push(event)
  return events
}

function terminalEvents(events: TurnEvent[]): TurnEvent[] {
  return events.filter((event) => event.kind === 'result' || event.kind === 'failure')
}

function createHarness(
  options: {
    binary?: string | undefined
    authStatus?: ProviderAuthStatus
    print?: GeminiPrintRunner
    now?: () => number
  } = {}
) {
  const captured: { binary: string; args: readonly string[]; options: GeminiPrintOptions }[] = []
  const defaultPrint: GeminiPrintRunner = async (binary, args, printOptions, onStdout) => {
    captured.push({ binary, args, options: printOptions })
    onStdout(
      [
        JSON.stringify({ event: 'init', conversation_id: generatedSession, init: { model: 'gemini-4-neon-high' } }),
        JSON.stringify({
          event: 'step_update',
          step_update: {
            text_delta: 'Hallo ',
            usage: { input_tokens: 120, output_tokens: 10 }
          }
        }),
        JSON.stringify({
          event: 'result',
          result: {
            conversation_id: generatedSession,
            status: 'SUCCESS',
            response: 'Fertig',
            structured_output: { kind: 'reply', body: 'Alles geprüft.' },
            usage: { input_tokens: 200, output_tokens: 35 }
          }
        })
      ].join('\n') + '\n'
    )
    return { exitCode: 0, stderr: '' }
  }

  const turns = geminiTurns({
    launch: launchCliCalls,
    findBinary: async () => ('binary' in options ? options.binary : '/opt/homebrew/bin/agy'),
    authStatus: async () => options.authStatus ?? 'signed-in',
    print: options.print ?? defaultPrint,
    now: options.now
  })
  return { turns, captured }
}

describe('geminiTurns', () => {
  it('verarbeitet einen NDJSON-Stream mit init, step_update und result inkl. structured_output', async () => {
    const { turns, captured } = createHarness()
    const events = await collect(turns.startTurn(turnInput(), new AbortController().signal))

    expect(captured).toHaveLength(1)
    expect(captured[0]?.binary).toBe('/opt/homebrew/bin/agy')
    expect(events).toEqual([
      { kind: 'started' },
      { kind: 'session-bound', sessionId: generatedSession },
      { kind: 'text-delta', text: 'Hallo ' },
      { kind: 'usage', inputTokens: 120, outputTokens: 10 },
      { kind: 'usage', inputTokens: 200, outputTokens: 35 },
      { kind: 'result', decision: { kind: 'reply', body: 'Alles geprüft.' } }
    ])
    expect(terminalEvents(events)).toHaveLength(1)
  })

  it('parst strukturiertes JSON aus result.response als Rückfall, wenn structured_output fehlt', async () => {
    const { turns } = createHarness({
      print: async (_bin, _args, _opts, onStdout) => {
        onStdout(
          JSON.stringify({ event: 'init', conversation_id: generatedSession }) +
            '\n' +
            JSON.stringify({
              event: 'result',
              result: {
                status: 'SUCCESS',
                response: JSON.stringify({ kind: 'no_reply' })
              }
            }) +
            '\n'
        )
        return { exitCode: 0, stderr: '' }
      }
    })

    const events = await collect(turns.startTurn(turnInput(), new AbortController().signal))
    expect(events.at(-1)).toEqual({ kind: 'result', decision: { kind: 'no_reply' } })
    expect(terminalEvents(events)).toHaveLength(1)
  })

  it('setzt die agy-Flags korrekt: --print=<prompt>, stream-json, disable-slash-commands, json-schema, timeout, model, effort, resume', async () => {
    const fixedNow = 1_700_000_000_000
    const { turns, captured } = createHarness({ now: () => fixedNow })

    const input = turnInput({
      session: { kind: 'resume', id: generatedSession },
      model: 'gemini-4-neon-high',
      effort: 'high',
      capabilityProfile: 'read-only',
      deadline: fixedNow + 95_000,
      prompt: 'Weiterarbeiten'
    })

    const events = await collect(turns.startTurn(input, new AbortController().signal))
    expect(events.at(-1)?.kind).toBe('result')

    const args = captured[0]?.args ?? []
    expect(args).toContain('--output-format')
    expect(args[args.indexOf('--output-format') + 1]).toBe('stream-json')
    expect(args).toContain('--disable-slash-commands')
    expect(args.some((arg) => arg.startsWith('--json-schema='))).toBe(true)
    expect(args[args.indexOf('--model') + 1]).toBe('gemini-4-neon-high')
    expect(args[args.indexOf('--effort') + 1]).toBe('high')
    expect(args[args.indexOf('--resume') + 1]).toBe(generatedSession)
    expect(args[args.indexOf('--print-timeout') + 1]).toBe('95s')

    // Prompt muss direkt als --print=<prompt> übergeben werden, nie als separates --print vor --output-format.
    expect(args).not.toContain('--print')
    const printFlag = args.find((arg) => arg.startsWith('--print='))
    expect(printFlag).toBeDefined()
    expect(printFlag).toContain('Weiterarbeiten')
  })

  it('bildet capabilityProfile read-only, edit und full auf die passenden agy-Modus-Flags ab', async () => {
    for (const [profile, expected] of [
      ['read-only', ['--mode', 'plan']],
      ['workspace', ['--mode', 'accept-edits']],
      ['full', ['--mode', 'auto']]
    ] as const) {
      const { turns, captured } = createHarness()
      await collect(turns.startTurn(turnInput({ capabilityProfile: profile }), new AbortController().signal))
      const args = captured[0]?.args ?? []
      for (const flag of expected) expect(args).toContain(flag)
      expect(args).not.toContain('--dangerously-skip-permissions')
    }
  })

  it('ignoriert unparsebare und unbekannte NDJSON-Zeilen ohne Ausnahme', async () => {
    const { turns } = createHarness({
      print: async (_bin, _args, _opts, onStdout) => {
        onStdout('kein json\n')
        onStdout(JSON.stringify({ event: 'future_event', payload: { x: 1 } }) + '\n')
        onStdout(JSON.stringify({ event: 'init', conversation_id: generatedSession }) + '\n')
        onStdout(
          JSON.stringify({
            event: 'result',
            result: { status: 'SUCCESS', structured_output: { kind: 'no_reply' } }
          }) + '\n'
        )
        return { exitCode: 0, stderr: '' }
      }
    })

    const events = await collect(turns.startTurn(turnInput(), new AbortController().signal))
    expect(events.at(-1)).toEqual({ kind: 'result', decision: { kind: 'no_reply' } })
    expect(terminalEvents(events)).toHaveLength(1)
  })

  it('meldet not-installed bei fehlendem Binary oder Pre-flight unavailable', async () => {
    const missing = createHarness({ binary: undefined })
    const eventsMissing = await collect(missing.turns.startTurn(turnInput(), new AbortController().signal))
    expect(eventsMissing).toEqual([{ kind: 'failure', reason: 'not-installed' }])

    const unavailable = createHarness({ authStatus: 'unavailable' })
    const eventsUnavailable = await collect(unavailable.turns.startTurn(turnInput(), new AbortController().signal))
    expect(eventsUnavailable).toEqual([{ kind: 'failure', reason: 'not-installed' }])

    const enoent = createHarness({
      print: async (): Promise<GeminiPrintOutput> => ({ reason: 'not-installed' })
    })
    const eventsEnoent = await collect(enoent.turns.startTurn(turnInput(), new AbortController().signal))
    expect(eventsEnoent).toEqual([{ kind: 'started' }, { kind: 'failure', reason: 'not-installed' }])
  })

  it('meldet signed-out bei Pre-flight signed-out oder Auth-Hinweis auf stderr', async () => {
    const preflight = createHarness({ authStatus: 'signed-out' })
    const eventsPreflight = await collect(preflight.turns.startTurn(turnInput(), new AbortController().signal))
    expect(eventsPreflight).toEqual([{ kind: 'failure', reason: 'signed-out' }])

    const stderrAuth = createHarness({
      print: async () => ({ exitCode: 1, stderr: 'Error 401: not signed in, please run agy login' })
    })
    const eventsStderr = await collect(stderrAuth.turns.startTurn(turnInput(), new AbortController().signal))
    expect(eventsStderr.at(-1)).toEqual({ kind: 'failure', reason: 'signed-out' })
    expect(terminalEvents(eventsStderr)).toHaveLength(1)
  })

  it('meldet rate-limited bei 429, quota oder RESOURCE_EXHAUSTED', async () => {
    for (const stderr of ['HTTP 429 Too Many Requests', 'quota exceeded', 'RESOURCE_EXHAUSTED']) {
      const { turns } = createHarness({
        print: async () => ({ exitCode: 1, stderr })
      })
      const events = await collect(turns.startTurn(turnInput(), new AbortController().signal))
      expect(events.at(-1)).toEqual({ kind: 'failure', reason: 'rate-limited' })
      expect(terminalEvents(events)).toHaveLength(1)
    }
  })

  it('meldet canceled bei AbortSignal und timeout bei abgelaufener Deadline', async () => {
    const controller = new AbortController()
    controller.abort()
    const { turns: abortedTurns } = createHarness()
    const abortedEvents = await collect(abortedTurns.startTurn(turnInput(), controller.signal))
    expect(abortedEvents).toEqual([{ kind: 'failure', reason: 'canceled' }])

    const runningController = new AbortController()
    const cancelDuringRun = createHarness({
      print: async (_bin, _args, options) => {
        expect(options.signal.aborted).toBe(false)
        runningController.abort()
        expect(options.signal.aborted).toBe(true)
        return { reason: 'canceled' }
      }
    })
    const duringEvents = await collect(cancelDuringRun.turns.startTurn(turnInput(), runningController.signal))
    expect(duringEvents.at(-1)).toEqual({ kind: 'failure', reason: 'canceled' })
    expect(terminalEvents(duringEvents)).toHaveLength(1)

    const fixedNow = 1_700_000_000_000
    const timedOut = createHarness({ now: () => fixedNow })
    const timeoutEvents = await collect(
      timedOut.turns.startTurn(turnInput({ deadline: fixedNow - 1 }), new AbortController().signal)
    )
    expect(timeoutEvents).toEqual([{ kind: 'failure', reason: 'timeout' }])

    const printTimeout = createHarness({
      print: async () => ({ reason: 'timeout' })
    })
    const printTimeoutEvents = await collect(printTimeout.turns.startTurn(turnInput(), new AbortController().signal))
    expect(printTimeoutEvents.at(-1)).toEqual({ kind: 'failure', reason: 'timeout' })
    expect(terminalEvents(printTimeoutEvents)).toHaveLength(1)
  })

  it('meldet invalid-result bei ungültigem structured_output oder fehlendem result-Event', async () => {
    const badSchema = createHarness({
      print: async (_bin, _args, _opts, onStdout) => {
        onStdout(
          JSON.stringify({ event: 'init', conversation_id: generatedSession }) +
            '\n' +
            JSON.stringify({
              event: 'result',
              result: { status: 'SUCCESS', structured_output: { kind: 'reply', body: '' } }
            }) +
            '\n'
        )
        return { exitCode: 0, stderr: '' }
      }
    })
    const badEvents = await collect(badSchema.turns.startTurn(turnInput(), new AbortController().signal))
    expect(badEvents.at(-1)).toEqual({ kind: 'failure', reason: 'invalid-result' })
    expect(terminalEvents(badEvents)).toHaveLength(1)

    const noResult = createHarness({
      print: async (_bin, _args, _opts, onStdout) => {
        onStdout(JSON.stringify({ event: 'init', conversation_id: generatedSession }) + '\n')
        return { exitCode: 0, stderr: '' }
      }
    })
    const noResultEvents = await collect(noResult.turns.startTurn(turnInput(), new AbortController().signal))
    expect(noResultEvents.at(-1)).toEqual({ kind: 'failure', reason: 'invalid-result' })
    expect(terminalEvents(noResultEvents)).toHaveLength(1)
  })

  it('lehnt einen Prompt über der Grenze des Turns mit too-large ab, ohne agy zu starten (P6)', async () => {
    const print = vi.fn<GeminiPrintRunner>()
    const { turns } = createHarness({ print })
    const events = await collect(
      turns.startTurn(turnInput({ prompt: 'x'.repeat(64 * 1024) }), new AbortController().signal)
    )
    expect(events).toEqual([{ kind: 'failure', reason: 'too-large' }])
    expect(print).not.toHaveBeenCalled()
  })

  it('meldet genau ein failure-Event bei ungültiger Eingabe oder unerwartetem Laufzeitfehler', async () => {
    const { turns } = createHarness({
      print: vi.fn(async () => {
        throw new Error('boom')
      })
    })
    const invalidEvents = await collect(turns.startTurn({} as TurnInput, new AbortController().signal))
    expect(invalidEvents).toEqual([{ kind: 'failure', reason: 'invalid-input' }])

    const crashedEvents = await collect(turns.startTurn(turnInput(), new AbortController().signal))
    expect(crashedEvents.at(-1)).toEqual({ kind: 'failure', reason: 'unclear' })
    expect(terminalEvents(crashedEvents)).toHaveLength(1)
  })
})

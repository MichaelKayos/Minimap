import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import {
  agyAgentCli,
  geminiTurns,
  type GeminiPrintOptions,
  type GeminiPrintRunner
} from '@src/main/adapters/gemini-provider/turns'
import type { ProviderAuthStatus, TurnEvent, TurnInput } from '@src/shared/agent-provider'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'
import { noPrograms } from '@tests/fakes/programs'
import type { CliCalls } from '@src/main/ports/agent-cli'
import type { CliCallReason } from '@src/shared/cli-calls/types'
import { agyCalls } from '@tests/fakes/agy-calls'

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
    access?: ProviderAuthStatus | { reason: CliCallReason }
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
    calls: agyCalls(
      { file: 'binary' in options ? (options.binary ?? null) : '/opt/homebrew/bin/agy' },
      options.print ?? defaultPrint
    ),
    access: async () => options.access ?? 'signed-in',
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

  it.each(['neue Session', 'Fortsetzung ohne init', 'zweites init'])(
    'verwirft fremde Gesprächs-IDs (%s)',
    async (mode) => {
      const resume = mode === 'Fortsetzung ohne init'
      const { turns } = createHarness({
        print: async (_bin, _args, _opts, write) => {
          if (!resume) write(JSON.stringify({ event: 'init', conversation_id: generatedSession }) + '\n')
          const conflict = mode === 'zweites init'
          if (conflict) write(JSON.stringify({ event: 'init', conversation_id: requestedSession }) + '\n')
          write(
            JSON.stringify({
              event: 'result',
              result: {
                status: 'SUCCESS',
                conversation_id: conflict ? generatedSession : requestedSession,
                structured_output: { kind: 'no_reply' }
              }
            })
          )
          return { exitCode: 0, stderr: '' }
        }
      })
      const input = resume ? turnInput({ session: { kind: 'resume', id: generatedSession } }) : turnInput()
      const events = await collect(turns.startTurn(input, new AbortController().signal))
      expect(terminalEvents(events)).toEqual([{ kind: 'failure', reason: 'invalid-result' }])
    }
  )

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

  it('nennt jeden Grund des Startdiensts und den zu langen Prompt am Turn (cli-aufrufe/53)', async () => {
    const reasonOf = async (calls: CliCalls, prompt = 'Text') => {
      const turns = geminiTurns({ calls, access: async () => 'signed-in', now: () => 0 })
      const input = { ...turnInput(), prompt, deadline: 1000 }
      return (await collect(turns.startTurn(input, new AbortController().signal))).at(-1)
    }
    const extra = (arg: string) => agyCalls({ stored: () => ({ extra: [arg] }), help: async () => '  --print' })
    const unfit = {
      ...agyCalls(),
      programs: { ...noPrograms, locate: async () => ({ reason: 'program-incompatible' }) }
    }
    expect(await reasonOf(extra('--gibt-es-nicht'))).toEqual({ kind: 'failure', reason: 'flag-unknown' })
    expect(await reasonOf(extra('--print'))).toEqual({ kind: 'failure', reason: 'flag-locked' })
    expect(await reasonOf(agyCalls(), 'a'.repeat(200_000))).toEqual({ kind: 'failure', reason: 'too-large' })
    expect(await reasonOf(agyCalls({ file: null }))).toEqual({ kind: 'failure', reason: 'not-installed' })
    expect(await reasonOf(unfit as CliCalls)).toEqual({ kind: 'failure', reason: 'program-incompatible' })
  })

  it('meldet not-installed bei fehlendem Binary oder Pre-flight unavailable', async () => {
    const missing = createHarness({ binary: undefined })
    const eventsMissing = await collect(missing.turns.startTurn(turnInput(), new AbortController().signal))
    expect(eventsMissing).toEqual([{ kind: 'failure', reason: 'not-installed' }])

    const unavailable = createHarness({ access: 'unavailable' })
    const eventsUnavailable = await collect(unavailable.turns.startTurn(turnInput(), new AbortController().signal))
    expect(eventsUnavailable).toEqual([{ kind: 'failure', reason: 'not-installed' }])

    const enoent = createHarness({
      print: async () => ({ reason: 'not-installed' })
    })
    const eventsEnoent = await collect(enoent.turns.startTurn(turnInput(), new AbortController().signal))
    expect(eventsEnoent).toEqual([{ kind: 'started' }, { kind: 'failure', reason: 'not-installed' }])
  })

  it('meldet signed-out bei Pre-flight signed-out oder Auth-Hinweis auf stderr', async () => {
    const preflight = createHarness({ access: 'signed-out' })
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

  it('reicht ein nicht bestätigtes Ende als unclear bis zum Turn (cli-aufrufe/47)', async () => {
    const { turns } = createHarness({ print: async () => ({ reason: 'unclear' }) })
    const events = await collect(turns.startTurn(turnInput(), new AbortController().signal))
    expect(events).toEqual([{ kind: 'started' }, { kind: 'failure', reason: 'unclear' }])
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

it.for([undefined, { MINIMAP_MCP_PORT: '47615' }])(
  'agy als Prozess bekommt die Kennungen einer fremden Claude-Code-Session nicht (security/12): %o',
  async (own, { skip }) => {
    skip(process.platform === 'win32', 'das Ersatzprogramm ist ein Skript für /bin/sh')
    const folder = mkdtempSync(join(tmpdir(), 'minimap-agy-'))
    onTestFinished(() => {
      vi.unstubAllEnvs()
      rmSync(folder, { recursive: true, force: true })
    })
    vi.stubEnv('CLAUDE_CODE_MESSAGING_TOKEN', 'fremdes-token')
    vi.stubEnv('HTTPS_PROXY', 'http://proxy.example')
    const binary = join(folder, 'agy')
    writeFileSync(binary, `#!/bin/sh\nenv > "${join(folder, 'env.txt')}"\n`)
    chmodSync(binary, 0o755)
    const turns = geminiTurns({
      calls: agyCalls({ file: binary, environment: { ...process.env }, id: 'linux' }),
      access: async () => 'signed-in',
      ...(own && { environment: () => own })
    })
    await collect(turns.startTurn(turnInput({ cwd: absolutePath(folder) }), new AbortController().signal))
    const inherited = readFileSync(join(folder, 'env.txt'), 'utf8')
    expect(inherited).toContain('HTTPS_PROXY=http://proxy.example')
    expect(inherited).not.toContain('CLAUDE_CODE_MESSAGING_TOKEN')
    if (own) expect(inherited).toContain('MINIMAP_MCP_PORT=47615')
  }
)

it('startet nicht ohne Frist: Hier merkt niemand, dass ein Lauf sich nicht mehr rührt (remote-control/445)', async () => {
  const print = vi.fn<GeminiPrintRunner>()
  const cli = agyAgentCli('linux', print)
  const plan = { program: '/usr/bin/agy', args: [], environment: {} } as unknown as Parameters<typeof cli.spawn>[0]
  const options = { deadline: 'none' as const, signal: new AbortController().signal }
  expect(await cli.spawn(plan, options, () => {})).toEqual({ reason: 'unsupported' })
  expect(print).not.toHaveBeenCalled()
})

it('startet nach Widerruf bei der zweiten Programmsuche keinen Gemini-Prozess', async () => {
  const print = vi.fn<GeminiPrintRunner>(async () => ({ reason: 'failed' }))
  const calls = agyCalls({}, print)
  const locate = vi.spyOn(calls.programs, 'locate')
  const turns = geminiTurns({ calls, access: async () => 'signed-in' })
  const mayStart = vi.fn(async () => locate.mock.calls.length < 2)
  const events = await collect(turns.startTurn(turnInput(), new AbortController().signal, mayStart))
  expect(locate).toHaveBeenCalledTimes(2)
  expect(mayStart).toHaveBeenCalledOnce()
  expect(print).not.toHaveBeenCalled()
  expect(terminalEvents(events)).toEqual([{ kind: 'failure', reason: 'canceled' }])
})

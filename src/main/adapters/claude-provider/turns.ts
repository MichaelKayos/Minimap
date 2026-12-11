import * as v from 'valibot'
import { turnInputSchema, type TurnEvent, type TurnInput } from '../../../shared/agent-provider'
import type { AgentTurns } from '../../ports/agent-provider'
import type { ClaudePrintOptions, ClaudeProcess } from '../../ports/claude-cli'
import { parsedJson } from '../../../shared/workflow/repo-config'
import { ClaudeTurnOutput } from './turn-output'
import type { ClaudeTurnSettings } from './turn-settings'

type Print = NonNullable<ClaudeProcess['printClaude']>
const authSchema = v.object({
  loggedIn: v.boolean(),
  authMethod: v.optional(v.string()),
  apiProvider: v.optional(v.string())
})
const scopeArgs = ['--setting-sources', '']
const maxPrompt = 64 * 1024

export async function claudePrintAuth(print: Print, options: ClaudePrintOptions) {
  let text = ''
  const outcome = await print([...scopeArgs, 'auth', 'status', '--json'], options, (part) => {
    text = (text + part).slice(0, 16384)
  })
  if ('reason' in outcome) return outcome.reason
  const read = v.safeParse(authSchema, parsedJson(text))
  if (!read.success) return 'failed'
  const { loggedIn, authMethod, apiProvider } = read.output
  return loggedIn &&
    outcome.exitCode === 0 &&
    authMethod === 'claude.ai' &&
    (!apiProvider || apiProvider === 'firstParty')
    ? 'signed-in'
    : 'signed-out'
}

const decisionJson = JSON.stringify({
  type: 'object',
  properties: {
    kind: { enum: ['reply', 'no_reply', 'delegate', 'request_human'] },
    body: { type: 'string', maxLength: 60000 },
    target: { type: 'string', pattern: '^agent:[a-z0-9]+(?:-[a-z0-9]+)*$' }
  },
  required: ['kind'],
  additionalProperties: false
})
const providerContext = [
  'Gib eine strukturierte Entscheidung zurück: reply, no_reply, delegate oder request_human.',
  'reply und request_human brauchen body. delegate braucht body und target aus den freigegebenen Adressen.'
].join(' ')

function turnArgs(input: TurnInput, permissions: object): string[] {
  const { capabilityProfile: profile, model, effort, session } = input
  const mode = profile === 'read-only' ? 'plan' : profile === 'edit' ? 'acceptEdits' : 'dontAsk'
  const rules =
    profile === 'full'
      ? permissions
      : {
          blockReadsOutsideWorkingDirectories: true,
          blockWritesOutsideWorkingDirectories: true
        }
  const args = [
    ...scopeArgs,
    '-p',
    '--verbose',
    '--output-format',
    'stream-json',
    '--include-partial-messages',
    '--permission-mode',
    mode,
    '--permission-prompts',
    'none',
    '--strict-mcp-config',
    '--disallowedTools',
    'mcp__*',
    '--settings',
    JSON.stringify({ disableAllHooks: true, permissions: rules }),
    '--json-schema',
    decisionJson,
    session.kind === 'new' ? '--session-id' : '--resume',
    session.id
  ]
  if (profile !== 'full') args.push('--tools', profile === 'edit' ? 'Read,Glob,Grep,Edit,Write' : 'Read,Glob,Grep')
  if (model) args.push('--model', model)
  if (effort) args.push('--effort', effort)
  return args
}

async function* stream(
  print: Print,
  input: TurnInput,
  args: string[],
  options: ClaudePrintOptions
): AsyncGenerator<TurnEvent> {
  const events: TurnEvent[] = []
  const stop = new AbortController()
  let wake: (() => void) | undefined
  const output = new ClaudeTurnOutput(input.session, (event) => {
    events.push(event)
    wake?.()
  })
  const finished = print(args, { ...options, signal: AbortSignal.any([options.signal, stop.signal]) }, (text) =>
    output.read(text)
  )
    .then((result) => output.end(result))
    .catch((): TurnEvent => ({ kind: 'failure', reason: 'unclear' }))
    .then((terminal) => {
      events.push(terminal)
      wake?.()
    })
  try {
    for (;;) {
      const event = events.shift()
      if (!event) {
        await new Promise<void>((ready) => (wake = ready))
        continue
      }
      yield event
      if (event.kind === 'result' || event.kind === 'failure') break
    }
  } finally {
    stop.abort()
    await finished
  }
}

export function claudeTurns(print: Print, policy: ClaudeTurnSettings): AgentTurns {
  return {
    async *startTurn(candidate, signal) {
      const read = v.safeParse(turnInputSchema, candidate)
      if (!read.success || !v.is(v.pipe(v.string(), v.uuid()), candidate.session?.id)) {
        yield { kind: 'failure', reason: 'invalid-input' }
        return
      }
      const input = read.output
      const { cwd, deadline } = input
      if (!(await policy.available().catch(() => false))) {
        yield { kind: 'failure', reason: 'permission-required' }
        return
      }
      const auth = await claudePrintAuth(print, { cwd, deadline, signal, stdin: '' }).catch(() => 'failed' as const)
      if (auth !== 'signed-in') {
        yield { kind: 'failure', reason: auth === 'unsupported' ? 'not-installed' : auth }
        return
      }
      const permissions = input.capabilityProfile === 'full' ? await policy.permissions().catch(() => undefined) : {}
      if (!permissions) {
        yield { kind: 'failure', reason: 'permission-required' }
        return
      }
      const stdin = Buffer.from(providerContext + '\n\n' + input.prompt, 'utf8')
        .subarray(0, maxPrompt)
        .toString('utf8')
      yield { kind: 'started' }
      yield* stream(print, input, turnArgs(input, permissions), { cwd, deadline, signal, stdin })
    }
  }
}

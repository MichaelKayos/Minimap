import * as v from 'valibot'
import { managedInboxTools, turnInputSchema, type TurnEvent, type TurnInput } from '../../../shared/agent-provider'
import type { AgentTurns } from '../../ports/agent-provider'
import type { ClaudePrintOptions, ClaudeProcess } from '../../ports/claude-cli'
import { parsedJson } from '../../../shared/workflow/repo-config'
import { ClaudeTurnOutput } from './turn-output'
import { REPORT_RESULT_TOOL } from '../../../shared/studio/studio-tool'
import { DECISION_JSON, formatTurnPrompt, streamTurnEvents } from '../turn-stream'
import type { ClaudeTurnSettings } from './turn-settings'

type Print = NonNullable<ClaudeProcess['printClaude']>
const authSchema = v.object({
  loggedIn: v.boolean(),
  authMethod: v.optional(v.string()),
  apiProvider: v.optional(v.string())
})
const scopeArgs = ['--setting-sources', '']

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

/**
 * Nie die MCP-Server des Nutzers (`--strict-mcp-config`); erlaubt sind nur das
 * Studio-Werkzeug `report_result` (design-studio/24) und die verwalteten
 * Inbox-Werkzeuge, sonst gar kein MCP-Werkzeug.
 */
function mcpArgs(input: TurnInput, command?: string): string[] {
  const configs: string[] = []
  const allowed: string[] = []
  if (input.studioMcpConfig) {
    configs.push(input.studioMcpConfig)
    allowed.push(REPORT_RESULT_TOOL)
  }
  if (command) {
    const server = {
      command,
      args: ['inbox', '--environment', input.cwd],
      env: { MINIMAP_INBOX_TURN: '${MINIMAP_INBOX_TURN}' }
    }
    configs.push(JSON.stringify({ mcpServers: { inbox: server } }))
    allowed.push(...managedInboxTools.map((name) => 'mcp__inbox__' + name))
  }
  if (configs.length === 0) return ['--strict-mcp-config', '--disallowedTools', 'mcp__*']
  return ['--mcp-config', ...configs, '--strict-mcp-config', '--allowedTools', allowed.join(',')]
}
function turnArgs(input: TurnInput, permissions: object, command?: string): string[] {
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
    ...mcpArgs(input, command),
    '--settings',
    JSON.stringify({ disableAllHooks: true, permissions: rules }),
    '--json-schema',
    DECISION_JSON,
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
  yield* streamTurnEvents(options.signal, async (signal, emit) => {
    const output = new ClaudeTurnOutput(input.session, emit)
    const result = await print(args, { ...options, signal }, (text) => output.read(text))
    return output.end(result)
  })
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
      const command = input.managedMcp ? await policy.managedMcpCommand?.().catch(() => undefined) : undefined
      if (
        input.managedMcp &&
        (!command ||
          input.session.kind !== 'new' ||
          [cwd, command].some((path) => path.includes('${') || path.includes('\0')))
      ) {
        yield { kind: 'failure', reason: 'invalid-input' }
        return
      }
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
      const stdin = formatTurnPrompt(input.prompt)
      yield { kind: 'started' }
      yield* stream(print, input, turnArgs(input, permissions, command), {
        cwd,
        deadline,
        signal,
        stdin,
        inboxTurn: input.managedMcp?.handle
      })
    }
  }
}

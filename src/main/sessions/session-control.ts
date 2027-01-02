/** Befehle des Session-Dienstes. Der Zugang bleibt beim nativen Schreiber und bei nextAccess. */
import type { SessionDecision } from './session-service'
import type { NativeConversation } from './native-conversation'
import { resumeSession, resumeWithPrompt } from './resume'
import { stopRunning } from './stop-terminal'
import { endNative } from './end-native'
import { messages } from '../../shared/i18n/current'

type Terminal = [...Parameters<typeof resumeSession>, (SessionDecision | undefined)?]
type Prompt = Parameters<typeof resumeWithPrompt>
type Native = ['native', Pick<NativeConversation, 'resume'>, (SessionDecision | undefined)?]
type Login = ['login', Pick<NativeConversation, 'acceptLogin'>]

function resume(...args: Native): ReturnType<NativeConversation['resume']>
function resume(...args: Login): ReturnType<NativeConversation['acceptLogin']>
function resume(kind: 'terminal', ...args: Terminal): ReturnType<typeof resumeSession>
function resume(kind: 'prompt', ...args: Prompt): ReturnType<typeof resumeWithPrompt>
function resume(...args: Native | Login | ['terminal', ...Terminal] | ['prompt', ...Prompt]) {
  if (args[0] === 'login') return args[1].acceptLogin()
  if (args[0] === 'native') return args[2] ? args[1].resume(args[2]) : args[1].resume()
  return resumeTerminal(args)
}

type TerminalRequest = ['terminal', ...Terminal] | ['prompt', ...Prompt]

function refusalMessage(reason: string) {
  const text = messages().failures.stop
  if (reason === 'running') return text.running
  if (reason === 'unresponsive') return text.unresponsive
  if (reason === 'not-sent') return text.notSent
  if (reason === 'busy') return messages().failures.rename.changing
  return text.unclear
}

function refused(kind: TerminalRequest[0], reason: string) {
  const failure = { kind: 'busy', message: refusalMessage(reason) } as const
  return kind === 'prompt' ? { failure } : { outcome: 'failed' as const, failure }
}

async function resumeTerminal(args: TerminalRequest) {
  const [kind, deps, root, id] = args
  const service = deps.service
  const row = service?.read.get(id)
  if (service && row) {
    if (row.place.environment !== root || row.kind !== 'terminal' || row.lifecycle === 'starting')
      return refused(kind, 'busy')
    const decision = args[0] === 'terminal' ? args[5] : undefined
    const pending = service.commands.settle(id, decision)
    const state = typeof pending === 'string' ? pending : await pending
    if (state !== 'clear' || (decision && !decision.current())) return refused(kind, state)
  }
  if (args[0] === 'prompt') return resumeWithPrompt(args[1], root, id, args[4])
  return resumeSession(args[1], root, id, args[4])
}

type Drain = ['drain', Pick<NativeConversation, 'stop'>]
type Close = ['native', Pick<NativeConversation, 'close'>]
type Interrupt = ['interrupt', NativeConversation]
type Halt = ['terminal', ...Parameters<typeof stopRunning>]
function stop(...args: Drain): ReturnType<NativeConversation['stop']>
function stop(...args: Close): ReturnType<NativeConversation['close']>
function stop(...args: Interrupt): ReturnType<typeof endNative>
function stop(...args: Halt): ReturnType<typeof stopRunning>
function stop(...args: Close | Interrupt | Halt | Drain) {
  if (args[0] === 'drain') return args[1].stop()
  if (args[0] === 'native') return args[1].close()
  if (args[0] === 'interrupt') return endNative(args[1])
  const [, ...terminal] = args
  return stopRunning(...terminal)
}

export const sessionControl = { resume, stop }

/** Ohne Handle bleibt nur der zuvor belegte Prozess. Nach jedem Warten neu prüfen. */
export async function stopPrevious<T extends string>(
  decision: SessionDecision,
  current: () => boolean,
  signal: (force: boolean) => Promise<boolean>,
  check: () => T
) {
  const valid = () => current() && decision.current()
  for (const force of [false, true]) {
    if (!valid() || !(await decision.confirm(force ? 'force' : 'stop'))) return check()
    const before = check()
    if (!valid() || before !== 'running') return before
    if (!(await signal(force))) return unsent(check())
    const state = await waitForStop(check)
    if (state !== 'running') return state
  }
  return 'unresponsive' as const
}

function unsent<T extends string>(state: T) {
  return state === 'running' ? ('not-sent' as const) : state
}

async function waitForStop<T extends string>(check: () => T) {
  for (let i = 0; i < 12; i++) {
    await new Promise((resolve) => setTimeout(resolve, 250))
    const state = check()
    if (state !== 'running') return state
  }
  return check()
}

import * as v from 'valibot'
import type { WindowConnection } from '../../ports/connection'
import { terminalStarts, type LaunchHandoff } from '../../sessions'
import { isClaudeInstance, isFurtherAccount } from '../../../shared/accounts/instance'
import { instanceId } from '../../../shared/sessions/provider-target'
import { targets } from '../../../shared/provider-settings'
import { terminalPrompt } from '../../../shared/sessions/native-handoff'
import { isCallRefusal } from '../../../shared/cli-calls/types'
import { sessionIdFrom } from '../../../shared/brands'
import type { NewSessionDependencies } from '../../sessions'
import type { ShellDependencies } from './shell'
import { startDirect } from './start-direct'
export type LaunchTransfer = (page: WindowConnection) => LaunchHandoff

async function directTransfer(
  shell: ShellDependencies,
  page: WindowConnection,
  prompt: string,
  handoff: NonNullable<Parameters<typeof startDirect>[3]>
): ReturnType<LaunchHandoff> {
  let claimed = false
  const result = await startDirect(
    shell,
    page,
    { instanceId: targets.direct.instanceId, prompt },
    {
      ...handoff,
      takeWriter(direct) {
        claimed = true
        return handoff.takeWriter(direct)
      }
    }
  )
  // Nach Übernahme der Reservierung kann der Prozess bereits gestartet sein.
  if ('reason' in result && claimed) return { reason: 'unclear' }
  if ('reason' in result) {
    const { reason } = result
    return { reason: reason === 'permission-required' || isCallRefusal(reason) ? reason : 'unavailable' }
  }
  const key = sessionIdFrom(result.value.shellId)
  return key ? { value: key } : { reason: 'unclear' }
}

// Neue CLI mit eigenen Anmeldedaten. Es wird niemals Text in eine fremde laufende PTY geschrieben.
export function chatTerminal(parts: NewSessionDependencies, shell: ShellDependencies): LaunchTransfer {
  return (page) => async (root, cwd, input, permitted, takeWriter, recheck) => {
    if (!permitted()) return { reason: 'permission-required' }
    const prompt = terminalPrompt(input.text, input.files)
    const id = String(input.providerId)
    if (id === targets.direct.instanceId)
      return directTransfer(shell, page, prompt, { cwd, permitted, takeWriter, recheck })
    if (!isClaudeInstance(id)) return { reason: 'unsupported' }
    // Der Chat eines weiteren Kontos geht im Terminal desselben Kontos weiter (mehrere-konten/04).
    const account = isFurtherAccount(id) ? { account: v.parse(instanceId, id) } : {}
    const terminalAllowed = (environment: string, folder?: string) =>
      environment === root && folder === cwd && permitted() && !!parts.terminalAllowed?.(root, cwd)
    const canLaunch = async () =>
      (!parts.canLaunch || (await parts.canLaunch())) && (await recheck()) && terminalAllowed(root, cwd)
    let launched = false
    const result = await terminalStarts.start(
      { ...parts, terminalAllowed, canLaunch, literalPrompt: true, reserveManual: async () => takeWriter() },
      root,
      { folder: '', name: input.name, profile: 'approval', prompt, ...account },
      page,
      (phase) => {
        if (phase === 'launching') launched = true
      },
      undefined,
      cwd === root ? undefined : { kind: 'existing', path: cwd }
    )
    if (result.ok) return { value: result.sessionId }
    if (isCallRefusal(result.failure.kind)) return { reason: result.failure.kind }
    if (result.failure.kind === 'not-started') return { reason: 'unavailable' }
    return { reason: launched ? 'unclear' : 'permission-required' }
  }
}

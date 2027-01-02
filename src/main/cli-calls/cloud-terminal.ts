import { posix, win32 } from 'node:path'
import { cloudCall } from '../../shared/cli-calls/cloud'
import { launchEnvironment } from '../../shared/cli-calls/environment'
import { stopReasonOf } from '../../shared/cli-calls/types'
import type { CloudAction } from '../../shared/sessions/cloud'
import { callPreparation } from './prepare'
import type { CallPrograms } from '../ports/agent-cli'
import type { TerminalCommand } from '../ports/agent-provider'
import type { HostPlatform } from '../ports/host-platform'
import type { NativeReply } from '../ports/native-agent-provider'

interface CloudParts {
  programs: CallPrograms
  platform: Pick<HostPlatform, 'id' | 'agentEnvironment'>
}

function supportsCloud(help: string | undefined, claude: boolean): boolean {
  const marker = claude ? /(?:^|\s)--cloud(?:\s|$)/m : /^\s*cloud\s/m
  return !!help && marker.test(help)
}

function executable(file: string, provider: string, windows: boolean): boolean {
  if (!windows) return posix.isAbsolute(file)
  return win32.isAbsolute(file) && win32.basename(file).toLowerCase() === provider + '.exe'
}

/** Nur der offizielle Terminalweg des angemeldeten Standardkontos. Keine Shell-Auswertung oder lokalen MCP-Zusätze. */
export function cloudTerminal({ programs, platform }: CloudParts) {
  const { prepare } = callPreparation({ programs, platform })
  const windows = platform.id === 'win32'
  const unsupported = { reason: 'program-incompatible' } as const
  async function program(provider: 'claude' | 'codex'): Promise<NativeReply<string>> {
    const claude = provider === 'claude'
    const found = await programs.locate(provider)
    if ('reason' in found) return { reason: stopReasonOf(found.reason) }
    const { file } = found
    if (found.shell !== undefined || !executable(file, provider, windows)) return unsupported
    const help = await programs.help(claude ? 'claude.terminal' : 'codex.terminal')
    if (!supportsCloud(help, claude)) return unsupported
    return { value: file }
  }
  return async (prompt: string, cloud: CloudAction): Promise<NativeReply<TerminalCommand>> => {
    const claude = cloud.kind === 'claude-start' || cloud.kind === 'claude-attach'
    const provider = claude ? 'claude' : 'codex'
    const found = await program(provider)
    if ('reason' in found) return found
    const { value: file } = found
    const { path, request } = cloudCall(prompt, cloud)
    const plan = await prepare(path, request)
    if ('reason' in plan) return { reason: stopReasonOf(plan.reason) }
    if (plan.provider !== provider || (plan.program && plan.program !== file)) return unsupported
    const env = claude ? launchEnvironment(plan, await platform.agentEnvironment(true), windows) : plan.environment
    return { value: { file, args: [...plan.args], env: { ...env }, startMarker: null } }
  }
}

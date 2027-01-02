import { terminalStarts } from '../../sessions'
import { gitFolder } from '../../../shared/git/worktrees'
import { sameFolder } from '../../../shared/path-containment'
import type { Disposable } from '../../ports/disposable'
import type { CheckoutWriter, NativeFolders } from '../../ports/native-folders'
import { randomUUID } from 'node:crypto'
import type * as v from 'valibot'
import { ROOT_ENTRY, sessionIdFrom, type AbsolutePath } from '../../../shared/brands'
import { isCallRefusal } from '../../../shared/cli-calls/types'
import type { shell } from '../../../shared/contract/shell'
import type { WindowConnection } from '../../ports/connection'
import type { ProviderPolicy, ProviderRegistry, SessionOwnership } from '../../providers'
import type { ShellDependencies } from './shell'
import type { ProviderInstance } from '../../ports/provider-instance'
import { CLOUD_SHELL_PREFIX } from '../../../shared/terminal/shell-name'
import { isCloudRequest } from '../../../shared/sessions/cloud'
import type { cloudTerminal } from '../../cli-calls'

export interface DirectParts {
  providers: Pick<ProviderRegistry, 'resolve'>
  policy: Pick<ProviderPolicy, 'allows'> & Partial<Pick<ProviderPolicy, 'accountStop'>>
  cloud?: ReturnType<typeof cloudTerminal>
  ownership: SessionOwnership
  nativeSessions: Pick<NativeFolders, 'claimWriter'>
}
type Input = v.InferOutput<typeof shell.startAgent.input>
type Output = v.InferOutput<typeof shell.startAgent.output>
const unavailable = { reason: 'unavailable' } as const
const denied = { reason: 'permission-required' } as const
const missing = { reason: 'no-folder' } as const

async function target(files: ShellDependencies['files'], root: AbsolutePath, folder = ROOT_ENTRY) {
  // resolve nimmt nur Einträge unterhalb der Umgebung an. Den Hauptordner prüft kind selbst.
  if (folder === ROOT_ENTRY) return (await files.kind(root, folder)) === 'folder' ? root : undefined
  const entry = await files.resolve(root, folder)
  if (entry.kind !== 'entry' || (await files.kind(root, folder)) !== 'folder') return
  return entry.target
}

interface Transfer {
  cwd: AbsolutePath
  permitted: () => boolean
  takeWriter: (direct?: CheckoutWriter) => Disposable
  recheck: () => Promise<boolean>
}

function destination(parts: ShellDependencies, root: AbsolutePath, input: Input, handoff?: Transfer) {
  return async () => {
    if (input.worktree) {
      if (input.folder || handoff) return undefined
      const known = parts.worktrees.rootsOf(root).find((path) => sameFolder(path, input.worktree!, parts.pathPlatform))
      return known ? gitFolder(known) : undefined
    }
    if (!handoff || handoff.cwd === root) return target(parts.files, root, input.folder)
    return parts.worktrees.rootsOf(root).includes(handoff.cwd) ? handoff.cwd : undefined
  }
}

/** Bei der Übergabe hält die Quelle bereits eine Reservierung bis zur Übernahme. */
async function reserveDirect(
  direct: DirectParts,
  root: AbsolutePath,
  cwd: AbsolutePath,
  worktrees: ShellDependencies['worktrees'],
  cloud: Input['cloud'],
  owner: CheckoutWriter,
  handoff?: Transfer
) {
  if (handoff) return { value: undefined }
  // Status und Diff lesen nur beim Anbieter. Aufräumen muss bis zum Ende der CLI warten.
  if (cloud?.kind === 'codex-status' || cloud?.kind === 'codex-diff') {
    const hold = await worktrees.reserveWorktreeShell(cwd)
    return hold ? { value: hold } : unavailable
  }
  const result = await direct.nativeSessions.claimWriter(root, cwd, { ...owner, attended: true })
  if ('reason' in result) return result.reason === 'missing-folder' ? missing : unavailable
  return result
}

function launchAllowed(
  { policy }: DirectParts,
  root: AbsolutePath,
  cwd: AbsolutePath,
  input: Input,
  handoff?: Transfer
) {
  if (!input.cloud) return !handoff || handoff.permitted()
  return !!policy.accountStop && !policy.accountStop(root, input.instanceId, cwd)
}

function launcher(
  direct: DirectParts,
  terminal: NonNullable<ProviderInstance['terminal']>,
  { cloud, instanceId, prompt }: Input,
  handoff?: Transfer
) {
  if (cloud) {
    const start = direct.cloud
    if (!start || handoff || !isCloudRequest(instanceId, prompt, cloud)) return
    return () => start(prompt, cloud)
  }
  if (terminal.strategy !== 'direct' || terminal.sessions) return
  return (folder: AbsolutePath) => terminal.launch(folder, {}, prompt)
}

function directIdentity({ cloud }: Input) {
  const id = sessionIdFrom(randomUUID())!
  return { id, shellId: (cloud ? CLOUD_SHELL_PREFIX : 'agent-') + id }
}

async function directContext(parts: ShellDependencies, page: WindowConnection, input: Input, handoff?: Transfer) {
  const { direct, registry, scopeOf } = parts
  const root = !page.isClosed() && registry.environmentOf(page)?.path
  if (!root) return { reason: 'no-environment' } as const
  const scope = scopeOf(page)
  const terminal = direct?.providers.resolve(input.instanceId)?.terminal
  if (!scope.alive || !direct || !terminal) return unavailable
  const run = launcher(direct, terminal, input, handoff)
  if (!run) return unavailable
  const choose = destination(parts, root, input, handoff)
  const cwd = await choose().catch(() => undefined)
  if (!cwd) return missing
  const allowed = () =>
    launchAllowed(direct, root, cwd, input, handoff) &&
    scope.alive &&
    !page.isClosed() &&
    registry.environmentOf(page)?.path === root &&
    direct.providers.resolve(input.instanceId)?.terminal === terminal &&
    direct.policy.allows(root, { instanceId: input.instanceId, kind: 'terminal' }, cwd)
  const launch = async () => {
    if (!allowed()) return denied
    const reply = await run(cwd)
    if ('reason' in reply) return isCallRefusal(reply.reason) ? { reason: reply.reason } : unavailable
    if (reply.value.startMarker !== null) return unavailable
    if ((await choose()) !== cwd) return missing
    if (handoff && !(await handoff.recheck())) return denied
    return reply
  }
  return { root, cwd, direct, launch, allowed }
}

/** Nur die lokale PTY bekommt eine ID. Ein späteres Öffnen bindet ausschließlich diese PTY wieder an. */
export async function startDirect(
  parts: ShellDependencies,
  page: WindowConnection,
  input: Input,
  handoff?: Transfer
): Promise<Output> {
  const context = await directContext(parts, page, input, handoff)
  if (context.reason !== undefined) return { reason: context.reason }
  const { root, cwd, direct, launch, allowed } = context
  if (!allowed()) return denied
  const { id, shellId } = directIdentity(input)
  const lease = direct.ownership.reserve(id, 'direct')
  if (!lease) return unavailable
  let started = false
  let use: Disposable | undefined
  try {
    const agent = input.instanceId
    const canShare = () => started && parts.terminals.shellsOf(page).some((s) => s.shellId === shellId && !s.ended)
    const owner: CheckoutWriter = { kind: 'direct', label: shellId, canShare }
    const reservation = await reserveDirect(direct, root, cwd, parts.worktrees, input.cloud, owner, handoff)
    if ('reason' in reservation) return reservation
    use = reservation.value
    const reply = await launch()
    if ('reason' in reply) return reply
    if (!allowed()) return denied
    const { agentRun, ...command } = reply.value
    const taken = terminalStarts.direct(parts.terminals, root, page, shellId, {
      sessionId: id,
      agent,
      cwd,
      command: { ...command, name: agent },
      ...(agentRun && { agentRun: { sessionId: id, provider: agentRun } }),
      takeFolderUse() {
        if (handoff) use = handoff.takeWriter(owner)
        return {
          dispose() {
            use?.dispose()
            lease.release(true)
          }
        }
      }
    })
    if (!taken) return unavailable
    started = true
    return { value: { shellId, agent, folder: cwd } }
  } catch {
    return unavailable
  } finally {
    if (!started) {
      use?.dispose()
      lease.release(true)
    }
  }
}

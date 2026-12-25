import * as v from 'valibot'
import type { AbsolutePath } from '../../../shared/brands'
import type { EngineCommand } from '../../../shared/workflows/engine'
import type { WorkflowRun } from '../../../shared/workflows/journal'
import { readWorkflow, type WorkflowNode } from '../../../shared/workflows/model'
import { stillValid } from '../../../shared/workflows/confirmation'
import {
  taskEffect,
  usageSchema,
  secretName,
  type TaskEffect,
  type WorkflowRight,
  type EffectPlan,
  type WorkflowUsage
} from '../../../shared/workflows/effects'
import type { WorkflowProfile } from '../../ports/workflow-profile'
import type { WorkflowCipher } from '../../ports/workflow-cipher'
import type { createWorkflowLibrary } from '../library'
import type { createWorkflowRuns } from '../runs'
import { sensitive } from '../runs/storage'
import { createLedger, permitted, ciphertext, conflict } from './ledger'
import { buildPlan, type WorkflowAuthority } from './plan'

interface Services {
  data: WorkflowProfile
  environment: AbsolutePath
  library: Pick<ReturnType<typeof createWorkflowLibrary>, 'version'>
  runs: Pick<ReturnType<typeof createWorkflowRuns>, 'get'>
  cipher?: WorkflowCipher | undefined
  containsSecret?: (text: string) => boolean
  rememberSecret?: (name: string, value: string) => void
  authority: WorkflowAuthority
}
interface EffectRequest {
  command: EngineCommand
  checkpoint: number
  right: WorkflowRight
  target: string
  estimate?: WorkflowUsage
}
type Action<T> = (input: {
  run: WorkflowRun
  node: WorkflowNode
  secrets: ReadonlyMap<string, string>
  stillAllowed: () => Promise<boolean>
}) => Promise<{ value: T; measured?: WorkflowUsage }>
type Problem = {
  reason:
    | 'profile'
    | 'target'
    | 'sensitive'
    | 'denied'
    | 'changed'
    | 'stale'
    | 'unavailable'
    | 'budget'
    | 'duplicate'
    | 'uncertain'
}
type Ledger = ReturnType<typeof createLedger>

function current(run: WorkflowRun, request: EffectRequest, claimed = false) {
  const last = run.checkpoints.at(-1)
  if (!last || (last.sequence !== request.checkpoint && !claimed)) return false
  if (['stopped', 'paused', 'cancelled', 'completed'].includes(last.state.status)) return false
  const cmd = request.command
  const bound = { target: cmd.runId, revision: cmd.revision }
  if ('reason' in stillValid(bound, { target: run.runId, revision: last.state.revision })) return false
  const source = run.checkpoints.find((point) => point.issued.includes(cmd.invocationId))
  if (!source || (source.kind === 'answer') !== (cmd.kind === 'resume')) return false
  return last.state.pending.some(
    (p) =>
      p.invocationId === cmd.invocationId &&
      p.nodeId === cmd.nodeId &&
      p.itemId === cmd.itemId &&
      p.status === 'running'
  )
}

/** Der Lauf ist an den ganzen Inhalt seiner Fassung gebunden, nicht nur an deren Kennung. */
function sameDefinition({ definition }: WorkflowRun, published: WorkflowRun['definition']) {
  const bound = { target: definition.id, checksum: JSON.stringify(definition) }
  return 'ok' in stillValid(bound, { target: published.id, checksum: JSON.stringify(published) })
}

interface Checked {
  run: WorkflowRun
  node: WorkflowNode
  effect: TaskEffect
  keys: string[]
  file: string
  local: NonNullable<ReturnType<Ledger['read']>>
}
async function check(
  parts: Services,
  ledger: Ledger,
  request: EffectRequest,
  claimed = false
): Promise<Checked | Problem> {
  const snapshot = parts.runs.get(request.command.runId)
  if ('reason' in snapshot || !current(snapshot.run, request, claimed)) return { reason: 'stale' } as const
  const { id, version } = snapshot.run.definition
  if (!version) return { reason: 'changed' } as const
  const doc = await parts.library.version({ id, version })
  if ('reason' in doc) return { reason: 'changed' }
  const parsed = readWorkflow(doc.definition)
  if ('reason' in parsed || !sameDefinition(snapshot.run, parsed.definition)) return { reason: 'changed' } as const
  return verify(parts, ledger, request, parsed.definition, doc.file, claimed)
}

function verify(
  parts: Services,
  ledger: Ledger,
  request: EffectRequest,
  definition: WorkflowRun['definition'],
  file: string,
  claimed = false
): Checked | Problem {
  const node = definition.nodes.find((n) => n.id === request.command.nodeId)
  if (!node) return { reason: 'target' } as const
  const effect = taskEffect(definition, node)
  if ('reason' in effect || request.right !== effect.right || request.target !== effect.target)
    return { reason: 'target' } as const
  const latest = parts.runs.get(request.command.runId)
  if ('reason' in latest || !current(latest.run, request, claimed)) return { reason: 'stale' } as const
  const test = latest.run.testNodeId
  if (test && test !== node.id) return { reason: 'denied' } as const
  const built = buildPlan(parts.environment, definition, file, parts.authority, node.id)
  if ('reason' in built) return built
  const keys = built.plan.permissions.map((item) => item.key)
  const local = ledger.read()
  if (!local || !permitted(local, file, keys, test ? latest.run.runId : undefined)) return { reason: 'denied' } as const
  const reason = conflict(local, usageEntry(request), effect)
  if (reason && !(claimed && reason === 'duplicate')) return { reason }
  return { run: latest.run, node, effect, keys, file, local }
}

async function resolve(
  cipher: WorkflowCipher | undefined,
  names: string[],
  local: NonNullable<ReturnType<Ledger['read']>>
) {
  const secrets = new Map<string, string>()
  const sealed = new Map<string, string>()
  for (const name of names) {
    const text = ciphertext(local, name)
    if (!text || !cipher) return undefined
    const read = await cipher.open(text)
    if ('reason' in read || !read.value) return undefined
    secrets.set(name, read.value)
    sealed.set(name, text)
  }
  return { secrets, sealed }
}

function usageEntry(request: EffectRequest) {
  const { runId, revision, invocationId, nodeId } = request.command
  return { runId, revision, invocationId, nodeId, estimate: request.estimate }
}

export function createWorkflowPolicy(parts: Services) {
  const ledger = createLedger(parts.data, parts.environment)
  async function preview(version: {
    id: string
    version: string
    file?: string
  }): Promise<{ plan: EffectPlan } | Problem> {
    const doc = await parts.library.version(version)
    if ('reason' in doc || (version.file !== undefined && doc.file !== version.file)) return { reason: 'changed' }
    if (parts.containsSecret && sensitive(doc.definition, parts.containsSecret)) return { reason: 'sensitive' }
    return buildPlan(parts.environment, doc.definition, doc.file, parts.authority)
  }
  async function approve(plan: EffectPlan, keys: string[], testRun?: string): Promise<{ ok: true } | Problem> {
    const result = await preview({ id: plan.id, version: plan.version, file: plan.file })
    if ('reason' in result) return result
    if (result.plan.file !== plan.file) return { reason: 'changed' }
    if (keys.some((key) => !result.plan.permissions.some((p) => p.key === key))) return { reason: 'denied' }
    return ledger.grant(plan.file, [...new Set(keys)], testRun)
  }
  async function saveSecret(name: string, value: string): Promise<{ ok: true } | Problem> {
    if (!v.is(secretName, name) || !value || !parts.cipher) return { reason: 'unavailable' }
    const encrypted = await parts.cipher.seal(value)
    if ('reason' in encrypted || encrypted.value === value) return { reason: 'unavailable' }
    const saved = ledger.update((project) => {
      project.secrets = project.secrets.filter((s) => s.name !== name)
      project.secrets.push({ name, ciphertext: encrypted.value })
      return undefined
    })
    if ('ok' in saved) parts.rememberSecret?.(name, value)
    return saved
  }
  async function perform<T>(input: EffectRequest, action: Action<T>): Promise<{ value: T } | Problem> {
    const request = structuredClone(input)
    if (!v.is(v.optional(usageSchema), request.estimate)) return { reason: 'budget' }
    const initial = await check(parts, ledger, request)
    if ('reason' in initial) return { reason: initial.reason }
    const opened = await resolve(parts.cipher, initial.effect.secretRefs, initial.local)
    if (!opened) return { reason: 'unavailable' }
    // Während des Entschlüsselns können Rechte, Fassung oder Zuordnung gewechselt haben.
    const { id, version } = initial.run.definition
    if (!version) return { reason: 'changed' }
    const doc = await parts.library.version({ id, version })
    if ('reason' in doc || initial.file !== doc.file) return { reason: 'changed' }
    const latest = readWorkflow(doc.definition)
    if ('reason' in latest || !sameDefinition(initial.run, latest.definition)) return { reason: 'changed' }
    const allowed = verify(parts, ledger, request, latest.definition, doc.file)
    if ('reason' in allowed) return allowed
    return execute(ledger, request, allowed, opened, action)
  }
  async function execute<T>(
    ledger: Ledger,
    request: EffectRequest,
    allowed: Checked,
    opened: { secrets: Map<string, string>; sealed: Map<string, string> },
    action: Action<T>
  ): Promise<{ value: T } | Problem> {
    const entry = usageEntry(request)
    const claimed = ledger.claim(
      entry,
      allowed.effect,
      allowed.file,
      allowed.keys,
      opened.sealed,
      allowed.run.testNodeId ? allowed.run.runId : undefined
    )
    if ('reason' in claimed) return claimed
    try {
      const privateValues = [...opened.secrets.values()]
      async function stillAllowed() {
        const checked = await check(parts, ledger, request, true)
        return (
          !('reason' in checked) &&
          'ok' in
            stillValid(
              { target: allowed.file, rights: allowed.keys },
              { target: checked.file, rights: checked.keys }
            ) &&
          [...opened.sealed].every(([name, text]) => ciphertext(checked.local, name) === text)
        )
      }
      const result = await action({ run: allowed.run, node: allowed.node, secrets: opened.secrets, stillAllowed })
      if (result.measured) {
        const usage = v.safeParse(usageSchema, result.measured)
        if (!usage.success || 'reason' in ledger.measure(entry, usage.output)) return { reason: 'uncertain' }
      }
      if (
        sensitive(
          result.value,
          (text) => !!parts.containsSecret?.(text) || privateValues.some((secret) => text.includes(secret))
        )
      )
        return { reason: 'sensitive' }
      return { value: result.value }
    } catch {
      return { reason: 'uncertain' }
    } finally {
      opened.secrets.clear()
    }
  }
  return {
    preview,
    /** Ob die Ablage der Freigaben lesbar ist; sonst sagt `granted` nichts. */
    readable: () => ledger.read() !== undefined,
    granted(plan: EffectPlan) {
      const local = ledger.read()
      return (
        !!local &&
        permitted(
          local,
          plan.file,
          plan.permissions.map((p) => p.key)
        )
      )
    },
    approve,
    perform,
    saveSecret,
    revoke: (file: string) => ledger.grant(file, []),
    usage: ledger.usage
  }
}

import type { AbsolutePath } from '../../../shared/brands'
import { effectiveOptions, type PrOptionReply, type PrOptionRequest } from '../../../shared/autopilot/pr-options'
import { readOptions, writeOptions } from '../../autopilot'
import type { PrBatch, PrRefusal } from '../../../shared/autopilot/pull-request'
import { createPullRequests, prTarget, type PrParts } from '../../pull-requests'

/** Der Nutzer benennt nur den PR. Der Hauptprozess prüft Arbeitskopie, Kontext und Branch beim Start erneut. */
export function prAutomation(parts: PrParts) {
  const prs = createPullRequests(parts)
  async function options(root: AbsolutePath, id: string, save?: PrOptionRequest): Promise<PrOptionReply> {
    const project = await parts.workContexts.projectId(root)
    if (!('value' in project)) return { reason: 'unavailable' }
    const result = await prs.list(root)
    const pr = 'value' in result ? result.value.items.find((p) => p.id === id) : undefined
    if (!pr) return { reason: 'unavailable' }
    if (!save) return readOptions(parts.prProfile, project.value, id, pr.contextId)
    if (save.contextId !== pr.contextId || save.id !== id) return { reason: 'stale' }
    return writeOptions(parts.prProfile, project.value, save)
  }
  async function target(root: AbsolutePath, id: string, batch?: PrBatch) {
    const result = await prs.list(root)
    if ('reason' in result) return refuse('unavailable')
    const pr = result.value.items.find((p) => p.id === id)
    const denied = batch && (await admission(parts, root, batch))
    if (denied) return denied
    return prTarget(parts, prs, root, pr)
  }
  return { target, options }
}

async function admission(parts: PrParts, root: AbsolutePath, batch: PrBatch) {
  const project = await parts.workContexts.projectId(root)
  if (!('value' in project)) return refuse('unavailable')
  const options = readOptions(parts.prProfile, project.value, batch.binding.id, batch.binding.contextId)
  if (!('value' in options) || options.value.revision !== batch.optionsRevision) return refuse('stale')
  const policy = effectiveOptions(options.value)
  if (policy.mode === 'assisted') return refuse('blocked')
  const limit = policy.mode === 'manual' ? 1 : policy.parallel
  if (batch.tickets.length > limit || (batch.startMinutes ?? 15) > policy.startMinutes) return refuse('capacity')
  return undefined
}

function refuse(reason: PrRefusal['reason']): PrRefusal {
  return { reason }
}

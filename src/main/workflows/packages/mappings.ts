import * as v from 'valibot'
import type { AbsolutePath } from '../../../shared/brands'
import { profileIdSchema } from '../../../shared/agent-profiles/model'
import type { ImportRequest, ImportSummary } from '../../../shared/contract/workflows'
import { secretName } from '../../../shared/workflows/effects'
import { portable } from '../../../shared/workflows/portable'
import { isRecord } from '../../../shared/util/as-object'
import { relativePath } from '../../../shared/workflow/paths'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import type { EnvironmentFiles } from '../../ports/environment-files'
type Mapping = ImportRequest['mappings'][number]

interface LocalMappings {
  files: EnvironmentFiles
  root: AbsolutePath
  profile: (id: string) => Promise<boolean>
}

async function validTarget({ kind, target }: Mapping, local: LocalMappings) {
  if (kind === 'secret') return v.is(secretName, target)
  if (kind === 'workflow') return /^\S+$/u.test(target)
  if (kind === 'agent') {
    const id = target.slice('agent:'.length)
    return target.startsWith('agent:') && v.is(profileIdSchema, id) && local.profile(id)
  }
  if (kind === 'skill' && !/^[\w-]+$/u.test(target)) return false
  const path = kind === 'skill' ? '.claude/skills/' + target + '/SKILL.md' : target
  const entry = relativePath(path)
  if (!entry || entry !== path) return false
  return (await local.files.kind(local.root, entry, { follow: false })) === 'file'
}

function apply(doc: WorkflowDefinition, mappings: Mapping[]) {
  const result = structuredClone(doc)
  const mapped = (kind: Mapping['kind'], source: string) =>
    mappings.find((m) => m.kind === kind && m.source === source)?.target
  for (const node of result.nodes) {
    if (node.kind === 'agent' && node.agentId) node.agentId = mapped('agent', node.agentId)
  }
  for (const lane of result.lanes) {
    if (lane.suggestedAgentId) lane.suggestedAgentId = mapped('agent', lane.suggestedAgentId)
  }
  for (const part of [result, ...result.nodes]) {
    if (part.settings) applyReferences(part.settings, mapped)
  }
  return portable(result)
}
function applyReferences(
  settings: Record<string, unknown>,
  mapped: (kind: Mapping['kind'], source: string) => string | undefined
) {
  const refs = v.safeParse(v.array(secretName), settings['secretRefs'])
  if (refs.success) settings['secretRefs'] = refs.output.map((key) => mapped('secret', key))
  for (const field of ['wait', 'trigger']) {
    const event = settings[field]
    if (!isRecord(event)) continue
    if (typeof event['path'] === 'string') event['path'] = mapped('file', event['path'])
    if (typeof event['workflowId'] === 'string') event['workflowId'] = mapped('workflow', event['workflowId'])
  }
  for (const key of ['skill', 'file'] as const) {
    const source = settings[key]
    if (typeof source === 'string') settings[key] = mapped(key, source)
  }
}

/** Die Auswahl muss zu genau den angezeigten Anforderungen passen. Keine implizite Übernahme fremder Profile. */
export async function assigned(
  doc: WorkflowDefinition,
  summary: ImportSummary,
  mappings: Mapping[],
  local: LocalMappings
) {
  if (mappings.length !== summary.requirements.length) return undefined
  for (const { kind, source } of summary.requirements) {
    const mapping = mappings.find((m) => m.kind === kind && m.source === source)
    if (!mapping || !(await validTarget(mapping, local))) return undefined
  }
  return apply(doc, mappings)
}

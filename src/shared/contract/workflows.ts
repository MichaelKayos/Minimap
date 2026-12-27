import * as v from 'valibot'
import { FILE_REASONS } from '../file-problem'
import { workflowDefinitionSchema } from '../workflows/model'
import { triggerSchema } from '../workflows/triggers'
import type { BpmnMetadata } from '../workflows/bpmn'
import { none, request, schemaOf } from './define'
import { name, path } from './values'
import { skillCommand, skillRemoval, skillRequest, skillStatus, skillWriteResult } from './workflow-skills'

const key = v.pipe(name, v.regex(/^\S+$/))
const file = v.pipe(name, v.nonEmpty())
const base = { file, revision: key }
const source = { ...base, next: file, id: key }
const metadata = schemaOf<BpmnMetadata>()(
  v.object({ targetNamespace: v.string(), id: v.optional(v.string()), isExecutable: v.optional(v.string()) })
)
const problem = v.object({
  entry: v.string(),
  reason: v.picklist([
    ...FILE_REASONS,
    'invalid',
    'xml',
    'unsupported',
    'immutable',
    'integrity',
    'archived',
    'binding',
    'referenced',
    'conflict',
    'mapping',
    'activation',
    'sensitive'
  ]),
  created: v.optional(v.string())
})
const document = v.object({ file: v.string(), revision: v.string(), definition: workflowDefinitionSchema, metadata })
const preview = v.object({
  nodes: v.array(v.object({ x: v.number(), y: v.number(), width: v.number(), height: v.number(), kind: v.string() })),
  flows: v.array(v.object({ from: v.number(), to: v.number() }))
})
const summary = v.object({
  preview,
  file: v.string(),
  revision: v.string(),
  id: v.string(),
  name: v.string(),
  version: v.optional(v.string()),
  archived: v.boolean(),
  /** Der Auslöser am Start; `undefined`, wenn er sich nicht lesen lässt. Die Ansicht „Autopiloten“ braucht ihn (workflows/76). */
  trigger: v.optional(triggerSchema)
})
const listing = v.object({ items: v.array(summary), problems: v.array(problem) })
const outcome = v.union([document, problem])

// Dieselbe Obergrenze wie beim XML-Import. Zyklische oder nicht serialisierbare Einstellungen ablehnen.
const definition = v.pipe(
  workflowDefinitionSchema,
  v.check((value) => {
    try {
      return JSON.stringify(value).length <= 1_000_000
    } catch {
      return false
    }
  })
)

export type WorkflowDocument = v.InferOutput<typeof document>
export type LibraryProblem = v.InferOutput<typeof problem>
export type WorkflowListing = v.InferOutput<typeof listing>

export const maxTransferBytes = 4_000_000
const data = v.pipe(v.string(), v.nonEmpty(), v.maxLength(maxTransferBytes))
const kind = v.picklist(['agent', 'skill', 'file', 'secret', 'workflow'])
const requirement = v.object({ kind, source: path })
const summaryImport = v.object({
  name: v.string(),
  personal: v.boolean(),
  requirements: v.array(requirement),
  calls: v.array(v.object({ id: v.string(), version: v.string() }))
})
const mapping = v.object({ kind, source: path, target: path })
const exportRequest = v.object({ ...base, personal: v.boolean(), format: v.picklist(['xml', 'package', 'markdown']) })
const importRequest = v.object({
  text: data,
  file,
  id: key,
  activateFor: path,
  mappings: v.pipe(v.array(mapping), v.maxLength(500))
})
export type ImportSummary = v.InferOutput<typeof summaryImport>
export type ExportRequest = v.InferOutput<typeof exportRequest>
export type ImportRequest = v.InferOutput<typeof importRequest>

export const workflows = {
  inspect: request('workflows.inspect', {
    in: v.object({ text: data }),
    out: v.union([summaryImport, problem]),
    reads: true
  }),
  exportFile: request('workflows.export-file', {
    in: exportRequest,
    out: v.union([v.object({ text: v.string() }), problem]),
    reads: true
  }),
  importDraft: request('workflows.import-draft', { in: importRequest, out: outcome }),
  list: request('workflows.list', { in: none, out: v.union([listing, problem]), reads: true }),
  open: request('workflows.open', { in: v.object({ file }), out: outcome, reads: true }),
  version: request('workflows.version', { in: v.object({ id: key, version: key }), out: outcome, reads: true }),
  create: request('workflows.create', { in: v.object({ file, definition }), out: outcome }),
  save: request('workflows.save', { in: v.object({ ...base, definition }), out: outcome }),
  copy: request('workflows.copy', { in: v.object(source), out: outcome }),
  rename: request('workflows.rename', { in: v.object({ ...base, next: file }), out: outcome }),
  archive: request('workflows.archive', { in: v.object({ ...base, archived: v.boolean() }), out: outcome }),
  remove: request('workflows.remove', {
    in: v.object(base),
    out: v.union([v.object({ removed: v.literal(true) }), problem])
  }),
  publish: request('workflows.publish', { in: v.object({ ...base, version: key }), out: outcome }),
  restore: request('workflows.restore', { in: v.object(source), out: outcome }),
  /** Workflow als Skill (workflows/31, ADR 0035): Zustand je Ziel mit Diffs; liest nur. */
  skillState: request('workflows.skill-state', { in: skillRequest, out: skillStatus, reads: true }),
  /** Schreibt den Skill in die gewählten Ziele, gegen den Stand des gezeigten Diffs. */
  skillWrite: request('workflows.skill-write', { in: skillCommand, out: skillWriteResult }),
  /** Benennt den Ordner nach einer Umbenennung des Workflows um (S5), nur auf Bestätigung. */
  skillRename: request('workflows.skill-rename', { in: skillCommand, out: skillWriteResult }),
  /** Entfernt nur Ordner mit dem Marker dieses Workflows (S16). */
  skillRemove: request('workflows.skill-remove', { in: skillRemoval, out: skillWriteResult })
}

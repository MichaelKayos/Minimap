import * as v from 'valibot'
import { storedCapabilityProfileSchema } from '../../agent-provider'
import { usageSchema } from '../effects'
import { definitionSettingsSchema, taskSettingsSchema } from '../settings'
import { waitSchema } from '../triggers'
import type { WorkflowDefinition, WorkflowNode } from '../model'

const text = v.pipe(v.string(), v.nonEmpty())
const minutes = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const shared = {
  rights: v.optional(storedCapabilityProfileSchema),
  isolation: v.optional(v.picklist(['worktree', 'workspace'])),
  budget: v.optional(usageSchema),
  timeout: v.optional(minutes),
  retries: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
  model: v.optional(text),
  effort: v.optional(text),
  skill: v.optional(text),
  file: v.optional(text),
  description: v.optional(v.string())
}
const taskSchema = v.looseObject({
  ...taskSettingsSchema.entries,
  ...shared,
  wait: v.optional(waitSchema),
  secretRefs: v.optional(v.array(v.string()), []),
  onError: v.optional(text),
  onTimeout: v.optional(text),
  maxParallel: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(1)))
})
const definitionSchema = v.looseObject({ ...definitionSettingsSchema.entries, ...shared })

export type SkillTaskSettings = v.InferOutput<typeof taskSchema>
export type DefinitionSettings = v.InferOutput<typeof definitionSchema>

/** Was der Skill aus den Einstellungen einer Aufgabe braucht. `portable()` hat sie schon geprüft;
 * passt etwas trotzdem nicht, gelten die Vorgaben. */
export function taskSettings(node: WorkflowNode): SkillTaskSettings {
  const read = v.safeParse(taskSchema, node.settings ?? {})
  return read.success ? read.output : v.parse(taskSchema, {})
}

export function definitionSettings(doc: WorkflowDefinition): DefinitionSettings {
  const read = v.safeParse(definitionSchema, doc.settings ?? {})
  return read.success ? read.output : v.parse(definitionSchema, {})
}

/** Die Regeln des Abschlusses als Liste; geprüfte Bedingungen (workflows/73) liest `factsOf`. */
export function completionRules(settings: SkillTaskSettings) {
  const rule = settings.completion
  if (rule === undefined) return []
  if (Array.isArray(rule)) return rule
  return typeof rule === 'object' ? [] : [rule]
}

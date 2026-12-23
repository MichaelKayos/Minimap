import type { Refused } from './file-problem'
import * as v from 'valibot'

const choice = v.picklist(['ask', 'overwrite', 'skip', 'both'])
export const importOptionsSchema = v.object({
  target: v.string(),
  contents: v.boolean(),
  include: v.array(v.string()),
  exclude: v.array(v.string()),
  conflict: choice
})
export type ImportOptions = v.InferOutput<typeof importOptionsSchema>
export function defaultImportOptions(): ImportOptions {
  return {
    target: '',
    contents: false,
    include: [],
    exclude: ['.git', 'node_modules', '.DS_Store', 'Thumbs.db'],
    conflict: 'ask'
  }
}
export const importProfileSchema = v.object({
  id: v.string(),
  name: v.string(),
  global: v.boolean(),
  options: importOptionsSchema
})
export type ImportProfile = v.InferOutput<typeof importProfileSchema>
export const importReasonSchema = v.picklist([
  'invalid',
  'denied',
  'missing',
  'changed',
  'space',
  'budget',
  'io',
  'busy',
  'cancelled',
  'expired',
  'storage',
  'conflict'
])
export type ImportReason = v.InferOutput<typeof importReasonSchema>
export type ImportResult<T> = { value: T } | Refused<ImportReason>
export const importItemSchema = v.object({
  source: v.string(),
  target: v.string(),
  directory: v.boolean(),
  size: v.number(),
  sensitive: v.boolean(),
  deselected: v.optional(v.boolean()),
  digest: v.optional(v.string()),
  targetDigest: v.optional(v.string()),
  sourceStamp: v.string(),
  targetStamp: v.string(),
  conflict: v.picklist(['none', 'exists', 'local', 'duplicate', 'blocked']),
  git: v.picklist(['unknown', 'ignored', 'tracked', 'new']),
  status: v.picklist(['pending', 'skipped', 'copying', 'copied', 'failed', 'undone']),
  reason: v.optional(importReasonSchema),
  backup: v.optional(v.string()),
  written: v.optional(v.string())
})
export type ImportItem = v.InferOutput<typeof importItemSchema>
export const importRunSchema = v.object({
  id: v.string(),
  started: v.number(),
  sources: v.array(v.string()),
  options: importOptionsSchema,
  status: v.picklist(['running', 'interrupted', 'complete', 'partial', 'undone']),
  items: v.array(importItemSchema),
  reason: v.optional(importReasonSchema)
})
export type ImportRun = v.InferOutput<typeof importRunSchema>
export const importDecisionSchema = v.object({ index: v.number(), choice, confirmed: v.boolean() })
export type ImportDecision = v.InferOutput<typeof importDecisionSchema>
export const importStateSchema = v.object({
  runs: v.array(importRunSchema),
  profiles: v.array(importProfileSchema),
  budget: v.number()
})
export type ImportState = v.InferOutput<typeof importStateSchema>

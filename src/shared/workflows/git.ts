import * as v from 'valibot'
import { isSafeRefName } from '../git/ref-name'
import type { WorkflowDefinition, WorkflowNode } from './model'

export const gitOperations = ['compare', 'commit', 'merge', 'rebase', 'resolve', 'cleanup'] as const
const operation = v.picklist(gitOperations)
const ref = v.pipe(v.string(), v.maxLength(255), v.check(isSafeRefName))
function parseGitTarget(text: string) {
  const [verb, branch, ...rest] = text.split(':')
  if (rest.length || !v.is(operation, verb) || !v.is(ref, branch)) return undefined
  if (verb === 'cleanup' && branch !== 'worktree') return undefined
  if ((verb === 'commit' || verb === 'resolve') && branch !== 'HEAD') return undefined
  return { operation: verb, branch }
}
export const gitActionSchema = v.pipe(
  v.strictObject({
    kind: v.literal('git'),
    target: v.pipe(
      v.string(),
      v.check((text: string) => !!parseGitTarget(text))
    ),
    message: v.optional(
      v.pipe(
        v.string(),
        v.maxLength(2000),
        v.check((text: string) => !!text.trim() && !text.includes('\0'))
      )
    )
  }),
  v.check((action) => !action.target.startsWith('commit:') || !!action.message)
)
export function gitAction(node: WorkflowNode) {
  if (node.kind !== 'service') return undefined
  const read = v.safeParse(gitActionSchema, node.settings?.['action'])
  if (!read.success) return undefined
  const target = parseGitTarget(read.output.target)
  return target && { ...read.output, ...target }
}
export type GitAction = NonNullable<ReturnType<typeof gitAction>>

/** Die engste ausdrückliche Einstellung entscheidet. Bei einem unbekannten Wert bleibt die Isolation bestehen. */
export function workflowIsolation(doc: WorkflowDefinition, node: WorkflowNode) {
  let current: WorkflowNode | undefined = node
  const seen = new Set<string>()
  while (current && !seen.has(current.id)) {
    const choice = current.settings?.['isolation']
    if (choice !== undefined) return choice === 'workspace' ? 'workspace' : 'worktree'
    seen.add(current.id)
    const parent: string | undefined = current.parentId
    current = parent ? doc.nodes.find((n) => n.id === parent) : undefined
  }
  return doc.settings?.['isolation'] === 'workspace' ? 'workspace' : 'worktree'
}

const questionSchema = v.object({
  kind: v.literal('workflow-git'),
  nodeId: v.string(),
  operation,
  target: v.string(),
  folder: v.string(),
  branch: v.string(),
  head: v.string(),
  tip: v.string(),
  changes: v.number(),
  conflicts: v.number(),
  active: v.nullable(v.string()),
  stamp: v.string(),
  blocked: v.boolean(),
  started: v.optional(v.boolean()),
  message: v.optional(v.string())
})
export type GitQuestion = v.InferOutput<typeof questionSchema>
export function gitQuestion(text: string | undefined) {
  const read = v.safeParse(v.pipe(v.string(), v.parseJson(), questionSchema), text)
  return read.success ? read.output : undefined
}

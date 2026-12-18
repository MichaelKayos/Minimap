import * as v from 'valibot'

/** Eine Referenz benennt einen Prüfweg. Sie enthält weder einen Befehl noch eine Freigabe. */
const identifier = v.pipe(v.string(), v.maxLength(128), v.regex(/^[a-zA-Z0-9_][a-zA-Z0-9_.-]*$/))
export const checkPlan = v.strictObject({
  kind: v.picklist(['standard', 'review', 'critical']),
  expectation: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(500), v.regex(/^[^·\r\n]+$/)),
  reference: v.variant('kind', [
    v.strictObject({ kind: v.literal('manual') }),
    v.strictObject({ kind: v.literal('studio') }),
    v.strictObject({ kind: v.literal('workflow'), id: identifier, version: identifier })
  ])
})
export type CheckPlan = v.InferOutput<typeof checkPlan>

export function readCheckPlan(value: string): CheckPlan | undefined {
  const [kind, expectation, target, ...extra] = value.split('·').map((piece) => piece.trim())
  if (extra.length || !target) return undefined
  const workflow = /^workflow:([^@]+)@([^@]+)$/.exec(target)
  const reference = workflow ? { kind: 'workflow', id: workflow[1], version: workflow[2] } : { kind: target }
  const result = v.safeParse(checkPlan, { kind, expectation, reference })
  return result.success ? result.output : undefined
}

function planReference(reference: CheckPlan['reference']): string {
  return reference.kind === 'workflow' ? `workflow:${reference.id}@${reference.version}` : reference.kind
}

export function planLine({ kind, expectation, reference }: CheckPlan): string {
  return `Prüfung: ${kind} · ${expectation} · ${planReference(reference)}`
}

import * as v from 'valibot'
import { newField, objectTypes, planType, readObjects } from './ecs-objects'
import type { ProductModel } from './product-model'

const text = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(4000))
const suggestion = v.strictObject({
  author: text,
  role: text,
  target: text,
  idea: text,
  assumption: text,
  fields: v.pipe(
    v.array(v.strictObject({ title: text, kind: v.picklist(['text', 'number', 'date', 'status']) })),
    v.minLength(1),
    v.maxLength(12)
  )
})
export type IdeaProposal = v.InferOutput<typeof suggestion>
export const proposalPair = v.strictTuple([suggestion, suggestion])
interface Request {
  idea: string
  revision: number
  types?: { id: string; title: string }[]
}
export type ProposeIdea = (input: Request) => Promise<unknown>

export function proposalReader() {
  let current = 0
  return {
    invalidate() {
      current++
    },
    async request(ask: ProposeIdea, idea: string, revision: number, types?: string) {
      const turn = ++current
      const input: Request = { idea, revision }
      if (types !== undefined) input.types = objectTypes(types)
      try {
        const response = await ask(input)
        if (turn !== current) return { reason: 'stale' } as const
        const result = v.safeParse(proposalPair, response)
        return result.success ? { value: result.output } : ({ reason: 'invalid' } as const)
      } catch {
        return { reason: turn === current ? 'invalid' : 'stale' } as const
      }
    }
  }
}

// Kein generierter Code. Zugelassen sind ausschließlich der Ideentext und
// ein neuer Typ ohne Zugriff auf Daten oder bestehende Eigenschaften.
export function previewIdea(base: ProductModel, proposal: IdeaProposal, idea: boolean, addType: boolean) {
  if (!idea && !addType) return { reason: 'empty' } as const
  const model = { ...base, idea: idea ? proposal.idea : base.idea }
  if (addType) {
    const data = readObjects(base.objects)
    if (!data) return { reason: 'invalid' } as const
    const fields = proposal.fields.map((f) => ({ ...newField(), ...f }))
    const next = planType(data, { id: crypto.randomUUID(), title: proposal.target, fields }).save(false)
    if (!next) return { reason: 'duplicate' } as const
    model.objects = next
  }
  if (model.objects === base.objects && model.idea === base.idea) return { reason: 'empty' } as const
  return { model }
}

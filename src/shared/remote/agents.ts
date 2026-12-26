/** Die Agenten der offenen Projekte auf dem Handy (remote-control/81): lesen, anlegen, ändern und freigeben. */
import * as v from 'valibot'
import { agentGlance, agentRefusals, agentReview, agentTemplate } from '../agent-editing'
import { profileFieldsSchema, profileWriteSchema } from '../agent-inbox/profile-edit'
import { profileIdSchema } from '../agent-profiles/model'
import { remoteItems } from '.'

const uuid = v.pipe(v.string(), v.uuid())

export const remoteAgentProjects = v.array(
  v.object({
    /** Das Projekt (`RemoteProject`). */
    id: v.string(),
    name: v.string(),
    /** Fehlt, wenn sich die Agenten gerade nicht lesen ließen. */
    team: v.optional(
      v.object({ agents: v.array(agentGlance), broken: v.array(v.string()), templates: v.array(agentTemplate) })
    )
  })
)
export type RemoteAgentProject = v.InferOutput<typeof remoteAgentProjects>[number]

const reasons = v.picklist([...agentRefusals, 'unavailable'])
const remoteAgent = v.object({
  version: v.string(),
  fields: profileFieldsSchema,
  review: v.optional(agentReview)
})
export type RemoteAgent = v.InferOutput<typeof remoteAgent>
export const remoteAgentAnswer = v.union([remoteAgent, v.object({ reason: reasons })])
export type RemoteAgentAnswer = v.InferOutput<typeof remoteAgentAnswer>

/** Wo der Agent `id` des Projekts `project` steht. */
export const agentPath = (project: string, id: string): string => `${remoteItems.agent}${project}/${id}`

const order = { request: uuid, project: uuid }
export const remoteAgentOrder = v.variant('kind', [
  /** `confirmed`: Die Rechte dürfen dabei weiter werden. */
  v.strictObject({ ...order, kind: v.literal('save'), write: profileWriteSchema, confirmed: v.boolean() }),
  /** Gibt genau die gelesene Fassung frei (`RemoteAgent.review`). */
  v.strictObject({ ...order, kind: v.literal('approve'), id: profileIdSchema, token: v.string() })
])
export type RemoteAgentOrder = v.InferOutput<typeof remoteAgentOrder>
/** Mit `confirm` ist nichts gespeichert: Die Rechte würden weiter und brauchen ein Ja. */
export const remoteAgentDone = v.object({
  id: v.optional(v.string()),
  confirm: v.optional(v.literal(true)),
  reason: v.optional(reasons)
})
export type RemoteAgentDone = v.InferOutput<typeof remoteAgentDone>

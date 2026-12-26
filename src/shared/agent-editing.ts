/**
 * Agenten eines Projekts, wie sie außerhalb der Inbox zu sehen und zu ändern sind (remote-control/81): Zeile, Vorlagen
 * und was vor dem ersten Lauf noch freizugeben ist. Seine Felder stehen in
 * `agent-inbox/profile-edit.ts`.
 */
import * as v from 'valibot'
import { agentProfileSchema, profileIdSchema } from './agent-profiles/model'

const { name, provider, activation, capabilityProfile } = agentProfileSchema.entries

export const agentGlance = v.object({
  id: profileIdSchema,
  name,
  description: v.string(),
  provider,
  activation,
  capabilityProfile,
  /** Diese Fassung ist noch nicht freigegeben: Vorher beginnt er nichts. */
  unapproved: v.exactOptional(v.literal(true))
})
export type AgentGlance = v.InferOutput<typeof agentGlance>

/** Eine Vorlage für einen neuen Agenten, mit den Texten in der Sprache der App. */
export const agentTemplate = v.object({
  id: v.string(),
  name: v.string(),
  body: v.string(),
  capabilities: v.array(v.string()),
  capabilityProfile
})
export type AgentTemplate = v.InferOutput<typeof agentTemplate>

/** Was an einer noch nicht freigegebenen Rolle anders ist als an der freigegebenen. */
export const roleParts = [
  'name',
  'description',
  'prompt',
  'provider',
  'model',
  'effort',
  'activation',
  'rights',
  'targets',
  'abilities',
  'template'
] as const
export type RolePart = (typeof roleParts)[number]

/** `token` bindet die Freigabe an genau diese Fassung. */
export const agentReview = v.object({
  token: v.string(),
  /** Bisher gab es keine freigegebene. */
  first: v.exactOptional(v.literal(true)),
  changed: v.array(v.picklist(roleParts)),
  /** Der Text ihrer Vorlage aus dem Projekt; er gehört mit zur Rolle. */
  template: v.exactOptional(v.string())
})
export type AgentReview = v.InferOutput<typeof agentReview>

export const agentRefusals = ['missing', 'changed', 'exists', 'invalid', 'too-large', 'uncertain'] as const
export type AgentRefusal = (typeof agentRefusals)[number]

import * as v from 'valibot'
import type { ProviderOffer, OfferRequest } from './provider-offer'
import { instanceId } from './provider-target'
import { identifier, type profile } from './native-values'

const kinds = v.picklist(['terminal', 'native', 'turn'])
export const environmentPolicy = v.strictObject({
  trusted: v.boolean(),
  instances: v.optional(v.array(instanceId)),
  kinds: v.optional(v.array(kinds)),
  models: v.optional(v.array(identifier)),
  readOnly: v.optional(v.boolean()),
  autonomous: v.optional(v.boolean()),
  handoffs: v.optional(v.boolean())
})
export type EnvironmentPolicy = v.InferOutput<typeof environmentPolicy>

export interface ProviderUse {
  instanceId: string
  kind: v.InferOutput<typeof kinds>
  autonomous?: boolean
  handoff?: boolean
  // Eine ausdrücklich gewählte Git-Aktion startet kein Modell. Schreibschutz und Zielbindung gelten weiter.
  git?: boolean
  model?: string | undefined
  profile?: v.InferOutput<typeof profile> | undefined
  // Nur Angebot oder Öffnen eines leeren Chats. Vor dem Senden gilt die konkrete Auswahl.
  preview?: boolean
  /**
   * Laufende Arbeit, das Lesen einer bestehenden Session oder eine Vorprüfung, der eine des Kontos folgt: Welche Konten im Projekt an sind, gilt dafür nicht
   * (mehrere-konten/19, D20). Alle anderen Regeln gelten weiter.
   */
  existing?: boolean
}

function permitsTarget(rule: EnvironmentPolicy, use: ProviderUse, provider: string) {
  if (!rule.trusted) return false
  // Eine Regel nennt Anbieter: `claude` gilt für jedes seiner Konten (D21), wie beim Abschalten eines Anbieters.
  if (rule.instances && !rule.instances.some((id) => id === use.instanceId || id === provider)) return false
  if (rule.kinds && !rule.kinds.includes(use.kind)) return false
  if (use.autonomous && rule.autonomous === false) return false
  return !use.handoff || rule.handoffs !== false
}

/** `provider`: der Anbieter der Instanz, wenn sie eins von mehreren seiner Konten ist. */
export function permitsProvider(rule: EnvironmentPolicy, use: ProviderUse, provider = use.instanceId) {
  if (!permitsTarget(rule, use, provider)) return false
  if (rule.models && !use.preview && !use.git && (!use.model || !rule.models.includes(use.model))) return false
  // Der Planmodus eines Turns garantiert keine native Sandbox.
  if (!rule.readOnly) return true
  return use.kind === 'native' && (use.preview || use.profile === 'read-only')
}

export function limitOffer(rules: EnvironmentPolicy[], input: OfferRequest, reply: ProviderOffer): ProviderOffer {
  if ('reason' in reply) return reply
  const { options } = reply.value
  const models = options.models.filter((model) => rules.every((rule) => !rule.models || rule.models.includes(model.id)))
  const profiles = options.profiles.filter((item) => item === 'read-only' || !rules.some((rule) => rule.readOnly))
  if (!models.length && (input.kind === 'native' || rules.some((rule) => rule.models)))
    return { reason: 'permission-required' }
  if (input.kind === 'native' && !profiles.length) return { reason: 'permission-required' }
  return { value: { ...reply.value, options: { models, profiles } } }
}

import * as v from 'valibot'
import { isFurtherAccount } from '../accounts/instance'
import { sameTarget } from '../provider-settings'
import { providerTarget, type ProviderTarget } from '../sessions/provider-target'
import { identifier } from '../sessions/native-values'

// Vorlagen können Anforderungen und eine Auswahl benennen. Weder ein Befehl
// noch ein Pfad oder eine Zustimmung gehört in eine Projektdatei, auch kein Konto (mehrere-konten/08).
const target = v.pipe(
  providerTarget,
  v.check(({ instanceId }) => !isFurtherAccount(instanceId))
)
const profile = v.picklist(['default', 'read-only', 'approval'])
const requirements = v.array(v.picklist(['terminal', 'native', 'read-only', 'approval']))
export const templateAgent = v.variant('mode', [
  v.strictObject({ mode: v.literal('portable'), requires: requirements }),
  v.strictObject({ mode: v.literal('bound'), target }),
  v.strictObject({
    mode: v.literal('configured'),
    target,
    model: identifier,
    effort: v.nullable(identifier),
    profile
  })
])
export type TemplateAgent = v.InferOutput<typeof templateAgent>

export function acceptsTemplate(template: TemplateAgent, target: ProviderTarget) {
  if (template.mode !== 'portable' && !sameTarget(template.target, target)) return false
  if (template.mode === 'bound') return true
  if (template.mode === 'configured')
    return template.profile === 'default' ? target.kind === 'terminal' : target.kind === 'native'
  return template.requires.every((item) =>
    item === 'terminal' ? target.kind === 'terminal' : target.kind === 'native'
  )
}

export function templateProfile(template: TemplateAgent) {
  if (template.mode === 'configured') return template.profile
  if (template.mode !== 'portable') return 'default'
  if (template.requires.includes('approval')) return 'approval'
  return template.requires.includes('read-only') ? 'read-only' : 'default'
}

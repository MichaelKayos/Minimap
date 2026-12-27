/**
 * Agentenprofile: wer im Projekt als Agent mitarbeitet (`.minimap/agents/<id>.md`). Sie gehören zum Kern
 * (erweiterungen/08, Entscheidung des Nutzers): Workflows und Autopilot lesen sie auch ohne Inbox; die Inbox
 * schreibt und zeigt sie. Format und Felder stehen, wie sie unter der Inbox standen.
 */
import * as v from 'valibot'
import { capabilityProfileSchema } from '../agent-provider'

const text = (length: number) => v.pipe(v.string(), v.maxLength(length))
const name = v.pipe(text(1_000), v.trim(), v.nonEmpty())
const unique = <T>(items: T[]): boolean => items.length === new Set(items).size
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const profileIdSchema = v.pipe(text(100), v.regex(slug))
/** Ein Mensch oder Agent als Adresse, etwa `human:owner` oder `agent:reviewer`. */
export const participantSchema = v.pipe(text(106), v.regex(/^(?:human|agent):[a-z0-9]+(?:-[a-z0-9]+)*$/))
export const participantsSchema = v.pipe(v.array(participantSchema), v.maxLength(100), v.check(unique))

export const profileProviders = ['claude-code', 'codex', 'gemini', 'ollama', 'mailbox'] as const
export type ProfileProvider = (typeof profileProviders)[number]

const schemaVersion = v.optional(v.literal(2))

export const agentProfileSchema = v.object({
  id: profileIdSchema,
  name,
  description: v.optional(v.fallback(text(1_000), ''), ''),
  schemaVersion,
  capabilities: v.optional(v.pipe(v.array(profileIdSchema), v.maxLength(100), v.check(unique))),
  provider: v.optional(v.picklist(profileProviders), 'claude-code'),
  model: v.optional(v.fallback(name, 'default'), 'default'),
  effort: v.optional(v.fallback(name, 'default'), 'default'),
  template: v.optional(profileIdSchema),
  activation: v.optional(v.fallback(v.picklist(['addressed', 'manual', 'disabled']), 'disabled'), 'manual'),
  allowedTargets: v.optional(v.fallback(participantsSchema, []), []),
  capabilityProfile: v.optional(v.fallback(capabilityProfileSchema, 'read-only'), 'read-only'),
  maxConcurrentRuns: v.optional(v.fallback(v.pipe(v.number(), v.safeInteger(), v.minValue(1)), 1), 1),
  body: text(65_536)
})

export type AgentProfile = v.InferOutput<typeof agentProfileSchema>

// Das Dokument in Version 2 (snake_case). Unbekannte Felder bleiben nur im Dokument.
const profile = agentProfileSchema.entries
export const profileDocumentSchema = v.looseObject({
  schema_version: v.literal(2),
  id: profileIdSchema,
  name: profile.name,
  description: v.optional(v.pipe(v.string(), v.maxLength(1000))),
  provider: v.picklist(profileProviders),
  capabilities: profile.capabilities,
  model: v.optional(name),
  effort: v.optional(name),
  template: profile.template,
  activation: v.picklist(['addressed', 'manual', 'disabled', 'mailbox']),
  allowed_targets: participantsSchema,
  // Ein Dokument von vor cli-aufrufe/28 nennt `workspace` noch `edit` (Q10); `readProfile` benennt es um.
  capability_profile: v.picklist([...capabilityProfileSchema.options, 'edit']),
  max_concurrent_runs: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(1)))
})

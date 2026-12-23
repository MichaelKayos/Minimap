import type { AbsolutePath } from '../../shared/brands'
import * as v from 'valibot'
import { agentProviderIdSchema, resolveProviderId } from '../../shared/agent-provider'
import { offersStartProfile, profileOfMode } from '../../shared/cli-calls/start-profiles'
import { efforts, sessionModelSchema, type NewSessionChoices } from '../../shared/new-session'
import { isRecord } from '../../shared/util/as-object'
import { orUndefined } from '../../shared/util/lenient'

const choicesSchema = v.object({
  folder: v.optional(v.fallback(v.string(), ''), ''),
  providerId: orUndefined(agentProviderIdSchema),
  model: orUndefined(sessionModelSchema),
  effort: orUndefined(v.picklist(efforts))
})

/**
 * Das Profil (cli-aufrufe/31): `profile`, sonst aus dem alten Wort (`permissionMode` bei Claude, `mode` bei Gemini)
 * nach der Vorgabe der Abbildung; nur eines, das der Start des Anbieters anbietet.
 */
function storedProfile(value: Record<string, unknown>) {
  const providerId = resolveProviderId(value['providerId'])
  const old = providerId === 'gemini' ? value['mode'] : value['permissionMode']
  const profile = value['profile'] ?? profileOfMode(providerId, old)
  return offersStartProfile(providerId, profile) ? profile : undefined
}

/** Übernimmt nur, was der Dialog auch anbietet; alte Einträge mit den Wörtern der CLIs bleiben lesbar. */
export function toChoices(value: unknown): NewSessionChoices {
  const record = isRecord(value) ? value : {}
  const choices: NewSessionChoices = v.parse(choicesSchema, record)
  const profile = storedProfile(record)
  return profile ? { ...choices, profile } : choices
}

type Failure = { reason: 'io' | 'unsupported-version' }
export interface SessionChoices {
  load(root: AbsolutePath): { value: NewSessionChoices } | Failure
  save(root: AbsolutePath, value: NewSessionChoices | undefined): Failure | undefined
}

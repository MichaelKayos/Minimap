/**
 * Wo Agentenprofile liegen und was das Öffnen eines Profils liefert (erweiterungen/08: zum Kern). Der Kanal
 * `inbox.open-profile` der Inbox antwortet in genau dieser Form.
 */
import * as v from 'valibot'
import { childEntry, ROOT_ENTRY } from '../brands'
import { schemaOf } from '../contract/define'
import { FILE_REASONS, type Refused } from '../file-problem'
import { agentProfileSchema, type AgentProfile } from './model'

export const profileMetadataDir = childEntry(ROOT_ENTRY, '.minimap')
export const agentProfileDir = childEntry(profileMetadataDir, 'agents')
export const agentProfileFile = (id: string) => childEntry(agentProfileDir, `${id}.md`)

const profileReason = v.picklist([...FILE_REASONS, 'invalid-fields'])
/** Abgelehnt beim Öffnen oder Schreiben eines Profils. */
export const profileRefusalSchema = v.object({ reason: profileReason })
export type ProfileRefusal = Refused<v.InferOutput<typeof profileReason>>

const version = v.pipe(v.string(), v.nonEmpty(), v.maxLength(160))
/** Geöffnet mit Version; `profile` fehlt, wenn die Datei kein gültiges Profil mit dieser ID ist. */
export type ProfileOpenResult = { ok: true; version: string; profile?: AgentProfile | undefined } | ProfileRefusal
export const profileOpenResultSchema = schemaOf<ProfileOpenResult>()(
  v.union([v.object({ ok: v.literal(true), version, profile: v.optional(agentProfileSchema) }), profileRefusalSchema])
)

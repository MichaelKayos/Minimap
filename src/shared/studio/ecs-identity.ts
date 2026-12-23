import * as v from 'valibot'
import type { AbsolutePath } from '../brands'
import type { Refused } from '../file-problem'
import { isStudioId, studioId } from './ids'

// Fachkennungen bleiben unverändert, auch wenn sie keine Studio-IDs sind.
const identifier = v.pipe(
  v.string(),
  v.check((value) => value.trim() !== '' && !value.includes('\0'))
)
const revision = v.pipe(v.number(), v.safeInteger(), v.minValue(1))

export const ecsObjectSchema = v.strictObject({
  environment: v.pipe(identifier, v.regex(/^(?:[A-Za-z]:[\\/]|\/|\\\\)/), v.brand('AbsolutePath')),
  type: identifier,
  id: identifier
})
type EcsObject = v.InferOutput<typeof ecsObjectSchema>

export const ecsRevisionSchema = v.strictObject({ object: ecsObjectSchema, revision })
type EcsRevision = v.InferOutput<typeof ecsRevisionSchema>

const reference = v.variant('kind', [
  v.strictObject({ kind: v.literal('current'), object: ecsObjectSchema }),
  v.strictObject({ kind: v.literal('pinned'), ...ecsRevisionSchema.entries })
])

// Position und Auswahl bleiben bei der jeweiligen Ansicht.
export const ecsPlacementSchema = v.strictObject({
  id: v.pipe(
    v.string(),
    v.check((value) => isStudioId('pl', value))
  ),
  target: reference
})

/** Einmal je Kopierabsicht. Nur die Identität übernehmen, keine Inhalte oder Rechte. */
export function copyEcsObject({ environment, type }: EcsObject, ms: number, random: Uint8Array): EcsObject {
  return { environment, type, id: studioId('ec', ms, random) }
}

interface EcsSource {
  object: EcsObject
  current: number
  revisions: readonly number[]
}

export function resolveEcsReference(
  environment: AbsolutePath,
  target: v.InferOutput<typeof reference>,
  sources: readonly EcsSource[]
): EcsRevision | Refused<'wrong-environment' | 'missing-object' | 'missing-revision'> {
  // Nur exakt die geöffnete Umgebung, auch wenn ein fremder Verweis samt Quelle vorliegt.
  const { object } = target
  if (object.environment !== environment) return { reason: 'wrong-environment' }
  const source = sources.find(
    ({ object: candidate }) =>
      candidate.environment === environment && candidate.type === object.type && candidate.id === object.id
  )
  if (!source) return { reason: 'missing-object' }

  const requested = target.kind === 'pinned' ? target.revision : source.current
  if (!v.is(revision, requested) || !source.revisions.includes(requested)) return { reason: 'missing-revision' }
  return { object, revision: requested }
}

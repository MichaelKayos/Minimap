/**
 * Die Markierung `.minimap/sandbox.json` (ADR 0048): Nur ein Ordner mit gültiger Markierung ist eine Sandbox. Was
 * fehlt, kaputt ist oder eine neuere Fassung trägt, ist keine. Unbekannte Felder stören nicht.
 */
import * as v from 'valibot'
import { childEntry, ROOT_ENTRY } from '../brands'
import { stripBom } from '../text-shape'
import { isRecord } from '../util/as-object'
import { notDeletedSchema, type NotDeleted } from './deletion'
import { SANDBOX_ID } from './folder-name'
import { createdAtSchema } from './model'

export const SANDBOX_MARKER_PATH = childEntry(ROOT_ENTRY, '.minimap', 'sandbox.json')

/** Die Fassung des Formats von `.minimap/sandbox.json`. */
const SANDBOX_MARKER_VERSION = 1

const markerSchema = v.object({
  version: v.literal(SANDBOX_MARKER_VERSION),
  /** Die sechs Zeichen aus dem Namen des Ordners. */
  id: v.pipe(v.string(), v.regex(SANDBOX_ID)),
  /** Millisekunden seit 1970. */
  createdAt: createdAtSchema,
  /** Das Profil, das sie angelegt hat (`sandboxProfile`). */
  profile: v.pipe(v.string(), v.nonEmpty()),
  /** Der Hash des ersten Commits: der Stand, ab dem etwas eine Änderung ist. */
  firstCommit: v.pipe(v.string(), v.regex(/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/)),
  /** Das letzte gescheiterte Löschen. Fehlt es oder ist es unlesbar, gilt die Markierung trotzdem. */
  notDeleted: v.fallback(v.optional(notDeletedSchema), undefined),
  /**
   * Seit wann feststeht, dass sie gelöscht wird: Der Nutzer stimmte zu, oder das letzte Zählen fand nichts. Nur unter
   * dem Namen zum Löschen bedeutet es etwas (`main/sandbox/settled.ts`). Fehlt es oder ist es unlesbar, steht es nicht
   * fest.
   */
  deletionSettledAt: v.fallback(v.optional(createdAtSchema), undefined),
  /** Nur in der alten Kopie einer behaltenen Sandbox: ihr neuer Ordner. */
  movedTo: v.fallback(v.optional(v.string()), undefined)
})

export type SandboxMarker = v.InferOutput<typeof markerSchema>

export function parseSandboxMarker(text: string): SandboxMarker | undefined {
  try {
    const parsed = v.safeParse(markerSchema, JSON.parse(stripBom(text)))
    return parsed.success ? parsed.output : undefined
  } catch {
    return undefined
  }
}

export const sandboxMarkerText = (marker: Omit<SandboxMarker, 'version'>): string =>
  `${JSON.stringify({ version: SANDBOX_MARKER_VERSION, ...marker }, null, 2)}\n`

/**
 * Der Text der Markierung mit dem Grund eines gescheiterten Löschens: Damit steht auch keines mehr fest. Alles andere
 * darin bleibt. `undefined`, wenn der Text keine gültige Markierung ist.
 */
export const withNotDeleted = (text: string, notDeleted: NotDeleted): string | undefined =>
  withFields(text, { notDeleted, deletionSettledAt: undefined })

/** Der Text der Markierung mit dem Vermerk, dass das Löschen feststeht. */
export const withDeletionSettled = (text: string, at: number): string | undefined =>
  withFields(text, { deletionSettledAt: at })

export const withoutDeletionSettled = (text: string): string | undefined =>
  withFields(text, { deletionSettledAt: undefined })

/** Der Text der Markierung einer alten Kopie mit dem Ordner, in den die Sandbox zog. */
export const withMovedTo = (text: string, movedTo: string): string | undefined => withFields(text, { movedTo })

function withFields(text: string, fields: Partial<SandboxMarker>): string | undefined {
  if (!parseSandboxMarker(text)) return undefined
  const marker: unknown = JSON.parse(stripBom(text))
  return isRecord(marker) ? `${JSON.stringify({ ...marker, ...fields }, null, 2)}\n` : undefined
}

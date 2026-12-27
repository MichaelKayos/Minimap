/** Das Löschen einer Sandbox (ADR 0048): die Gründe, aus denen sie bleibt. */
import * as v from 'valibot'
import type { Refused } from '../file-problem'
import { createdAtSchema } from './model'

/**
 * `not-sandbox`: keine gültige Markierung dieses Profils. `outside-root`: liegt nicht direkt im Sandbox-Ordner.
 * `foreign-writer`: Dort läuft etwas, das Minimap nicht selbst gestartet hat, oder es lässt sich nicht nachsehen.
 * `busy`: Eigenes endete nicht rechtzeitig, ein Programm hält den Ordner, oder Minimap behält
 * die Sandbox gerade (das merkt sich die Markierung nicht). Diese Gründe nennt die Markierung.
 */
export const NOTED_REFUSALS = ['not-sandbox', 'outside-root', 'foreign-writer', 'busy', 'failed'] as const

/**
 * `changed`: Es sollte nur unverändert gelöscht werden, und sie hat Änderungen oder ihr Stand ist unbekannt.
 * `running`: ebenso, und dort läuft Eigenes. Kein gescheitertes Löschen: Die Markierung nennt beides nicht.
 */
export const DELETION_REFUSALS = [...NOTED_REFUSALS, 'changed', 'running'] as const

export type DeletionRefusal = (typeof DELETION_REFUSALS)[number]

/** `remainder`: Die Sandbox ist weg, Teile liegen noch als `.loeschen-<Kennung>` im Sandbox-Ordner. */
export type DeletionResult = { deleted: true; remainder: boolean } | Refused<DeletionRefusal>

/** Warum und wann das Löschen zuletzt nicht ging, für „Nicht gelöscht · …“ auf der Startseite. */
export const notDeletedSchema = v.object({ reason: v.picklist(NOTED_REFUSALS), at: createdAtSchema })

export type NotDeleted = v.InferOutput<typeof notDeletedSchema>

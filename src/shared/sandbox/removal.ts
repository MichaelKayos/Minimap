/** „Sandbox löschen …“ jederzeit (ADR 0048, sandbox-projekt/08): was die Rückfrage braucht und wie es ausging. */
import type { DeletionRefusal } from './deletion'

/**
 * Was dort läuft und mit dem Löschen endet. `foreign-writer`: Dort arbeitet Fremdes, oder es lässt sich nicht
 * nachsehen; dann fragt niemand. `unknown`: Die Zeit reichte nicht.
 */
export type SandboxWorkReply = { sessions: number; terminals: number } | { reason: 'foreign-writer' | 'unknown' }

/** `cancelled`: Der Nutzer wollte ungespeicherte Dateien nicht aufgeben; nichts ist geschehen. */
export type SandboxRemoveReply = { deleted: true } | { cancelled: true } | { reason: DeletionRefusal }

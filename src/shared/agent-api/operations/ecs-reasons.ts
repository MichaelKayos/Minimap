/** Die eigenen Gründe der Operationen `ecs.*` (studio-ecs/33, 35), je mit ihrer Klasse (`../define-operation.ts`). */
import { COMMON_REASONS } from '../define-operation'

/**
 * Warum das Produktmodell der Umgebung nicht lesbar ist: `unavailable` (Datei nicht lesbar oder Design-Studio aus),
 * `model-invalid` (die Datei ist kein Modell, das diese Fassung liest).
 */
export const ECS_READ_REASONS = { unavailable: 'other', 'model-invalid': 'other' } as const

/**
 * Dazu, warum eine Änderung nicht geschah: `revision-changed` (der erwartete Stand gilt nicht mehr),
 * `incompatible-version` (die Kopie gehört zu einer anderen Hauptversion der Regel), `model-full` (zu groß).
 */
export const ECS_REASONS = {
  ...ECS_READ_REASONS,
  'revision-changed': COMMON_REASONS['revision-changed'],
  'incompatible-version': 'other',
  'model-full': 'other'
} as const

/** Warum `ecs.replay` eine Aufzeichnung nicht bestätigt: Mit ihren Eingaben fällt die Entscheidung heute anders aus. */
export const ECS_REPLAY_REASONS = { 'record-mismatch': 'other' } as const

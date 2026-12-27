/**
 * Was der Abschnitt „Designsysteme“ je Designsystem zeigt (design-systems/05,
 * D14, D31, D36): Name mit „Standard“, darunter die Session der Datei des
 * Designsystems mit Statuswort, „n geändert“ und die Zustände; dazu die
 * Reihenfolge (Standard zuerst, dann nach Namen) und welche Einträge ab
 * sieben sichtbar bleiben.
 */
import type { Session } from '../../../shared/session'
import { designSystemRecordOf, linkedPrototypes } from '../../../shared/studio/design-system-link'
import type { DesignSystemReason, DesignSystemsSnapshot } from '../../../shared/studio/design-systems-model'
import type { StudioEntry } from '../../../shared/studio/model'
import { m } from '../composables/use-i18n'
import { studioRow, type StudioRow } from './studio-rows'

export interface DesignSystemRow extends Pick<StudioRow, 'session' | 'status' | 'statusWord' | 'hasSession'> {
  id: string
  /** Der Name aus der `DESIGN.md`; liest sie sich nicht, die ID des Ordners. */
  name: string
  isDefault: boolean
  /** Die Datei des Designsystems unter `prototypes/` (D9); ohne sie lässt es sich nicht öffnen. */
  recordId?: string | undefined
  /** Verknüpfte Prototypen, für den Tooltip. */
  linked: number
  /** Davon „Designsystem geändert“. */
  changed: number
  /** Davon „Tokens warten“ (design-systems/08, D23). */
  tokensWaiting: number
  /** „Tokens ungültig“: der Grund als Text. */
  invalid?: string | undefined
  /** Statt „Tokens ungültig“ ein ruhiges Wort: „DESIGN.md fehlt“ oder „Neuere Fassung“ (D20). */
  calm?: string | undefined
  worktree?: string | undefined
  linkedFile?: string | undefined
}

type Editable = Extract<StudioEntry, { kind: 'editable' }>

const isEditable = (entry: StudioEntry): entry is Editable => entry.kind === 'editable'

/**
 * Wie ein Grund am Designsystem steht (D20): Ein Ordner, dessen `DESIGN.md`
 * noch entsteht, und eine Datei aus einer neueren Fassung sind kein Fehler und
 * stehen als ruhiges Wort; jeder andere Grund ist „Tokens ungültig“ mit Text.
 */
export function designSystemNotice(reason: DesignSystemReason | undefined): { invalid?: string; calm?: string } {
  if (!reason) return {}
  const words = m().studio.designSystems
  if (reason === 'missing-design' || reason === 'newer-version') return { calm: words.calm[reason] }
  return { invalid: words.reasons[reason] }
}

/** Die Zeilen in ihrer Reihenfolge: Standard zuerst, dann nach Namen (D31). */
export function designSystemRows(
  snapshot: Pick<DesignSystemsSnapshot, 'default' | 'systems'> & Partial<Pick<DesignSystemsSnapshot, 'tokensWaiting'>>,
  entries: readonly StudioEntry[],
  sessions: readonly Session[]
): DesignSystemRow[] {
  const prototypes = entries.filter(isEditable)
  const rows = snapshot.systems.map((system): DesignSystemRow => {
    const record = designSystemRecordOf(prototypes, system.id)
    const session = record ? studioRow(record, sessions) : undefined
    const linked = linkedPrototypes(prototypes, system, snapshot.tokensWaiting)
    return {
      id: system.id,
      name: system.name ?? system.id,
      isDefault: system.id === snapshot.default,
      recordId: record?.id,
      session: session?.hasSession ? session.session : m().studio.noSession,
      status: session?.status,
      statusWord: session?.statusWord,
      hasSession: !!session?.hasSession,
      linked: linked.length,
      changed: linked.filter(({ relation }) => relation === 'changed').length,
      tokensWaiting: linked.filter(({ tokensWaiting }) => tokensWaiting).length,
      ...designSystemNotice(system.invalid),
      worktree: system.worktree,
      linkedFile: system.linkedFile
    }
  })
  return rows.sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name))
}

/** Ab so vielen Einträgen zeigt der Abschnitt nur die wichtigen (D31). */
export const FEW_DESIGN_SYSTEMS = 7

/** Braucht das Designsystem Aufmerksamkeit: geänderte Prototypen, ungültige Tokens (kein ruhiges Wort), Worktree, Session *braucht dich*. */
function needsAttention(row: DesignSystemRow): boolean {
  return row.changed > 0 || !!row.invalid || !!row.worktree || row.status === 'needs-you'
}

/**
 * Was sichtbar ist: unter sieben oder mit „Alle anzeigen“ alles; sonst der
 * Standard, das offene und die auffälligen, in derselben Reihenfolge.
 * `hidden`: wie viele dabei fehlen.
 */
export function visibleDesignSystems(
  rows: readonly DesignSystemRow[],
  { open, showAll }: { open: string | undefined; showAll: boolean }
): { rows: DesignSystemRow[]; hidden: number } {
  if (showAll || rows.length < FEW_DESIGN_SYSTEMS) return { rows: [...rows], hidden: 0 }
  const shown = rows.filter(
    (row) => row.isDefault || (open !== undefined && row.recordId === open) || needsAttention(row)
  )
  return { rows: shown, hidden: rows.length - shown.length }
}

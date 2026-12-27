/**
 * Was ein Designsystem als Tab zeigt (design-systems/07, D7, D9, D22, D25,
 * D29, D33): welches Designsystem der aktive Tab ist, die verknüpften
 * Prototypen für den Reiter „Prototypen (n)“ (nach Zustand sortiert, mit
 * Session und Statuswort), wie viele davon „nicht übernommen“ sind und ob
 * statt der Seite „Musterseite fehlt“ steht. Reine Regeln, ohne DOM.
 */
import type { Session } from '../../../shared/session'
import {
  designFileOf,
  designSystemRecordOf,
  designSystemRelation,
  isDesignSystemRecord,
  linkedPrototypes,
  referencedDesignSystem
} from '../../../shared/studio/design-system-link'
import type { DesignSystemEntry } from '../../../shared/studio/design-systems-model'
import type { StudioEntry } from '../../../shared/studio/model'
import { m } from '../composables/use-i18n'
import { studioRow, type StudioRow } from './studio-rows'

type Editable = Extract<StudioEntry, { kind: 'editable' }>

/** Wie ein verknüpfter Prototyp in der Liste steht; „geändert“ geht vor „Tokens warten“ (D28). */
type LinkedState = 'changed' | 'tokens-waiting' | 'current'

/** Ein verknüpfter Prototyp im Reiter „Prototypen (n)“. */
interface LinkedPrototypeRow extends Pick<StudioRow, 'session' | 'status' | 'statusWord' | 'hasSession'> {
  id: string
  name: string
  state: LinkedState
}

/** Das Designsystem des aktiven Tabs und seine Datei unter `prototypes/` (D9). */
interface OpenDesignSystem {
  system: DesignSystemEntry
  record: Editable
}

const isEditable = (entry: StudioEntry): entry is Editable => entry.kind === 'editable'

/**
 * Ist der Prototyp `prototypeId` die Datei eines Designsystems, das der Stand
 * kennt? Nur die gültige Datei (die älteste, `designSystemRecordOf`) zählt.
 */
export function openDesignSystem(
  prototypeId: string | undefined,
  entries: readonly StudioEntry[],
  systems: readonly DesignSystemEntry[]
): OpenDesignSystem | undefined {
  if (prototypeId === undefined) return undefined
  const prototypes = entries.filter(isEditable)
  const own = prototypes.find(({ id }) => id === prototypeId)?.designSystem?.id
  if (own === undefined) return undefined
  const record = designSystemRecordOf(prototypes, own)
  const system = systems.find(({ id }) => id === own)
  return record?.id === prototypeId && system ? { system, record } : undefined
}

/**
 * Ein Prototyp als Tab und sein Designsystem (design-systems/09, D11, D17),
 * mit Datei, Dev-URL oder ohne Quelle: `system` fehlt ohne Verknüpfung („Kein Designsystem“) oder wenn
 * der Stand das verknüpfte nicht kennt; `relation` nur mit beidem. Die Datei
 * eines Designsystems ist kein Prototyp; ihre Leiste ist die der Musterseite.
 */
interface OpenPrototype {
  record: Editable
  system?: DesignSystemEntry | undefined
  relation?: 'changed' | 'current' | undefined
}

export function openPrototype(
  prototypeId: string | undefined,
  entries: readonly StudioEntry[],
  systems: readonly DesignSystemEntry[]
): OpenPrototype | undefined {
  const record = entries.filter(isEditable).find(({ id }) => id === prototypeId)
  if (!record || isDesignSystemRecord(record)) return undefined
  const link = record.designSystem
  const system = link && systems.find(({ id }) => id === link.id)
  if (!link || !system) return { record }
  return { record, system, relation: designSystemRelation(link, system) }
}

const ORDER: Record<LinkedState, number> = { changed: 0, 'tokens-waiting': 1, current: 2 }

/** Die verknüpften Prototypen: zuerst „Designsystem geändert“, dann „Tokens warten“, dann „Aktuell“; je nach Namen. */
export function linkedPrototypeRows(
  system: Pick<DesignSystemEntry, 'id' | 'guidanceHash'>,
  entries: readonly StudioEntry[],
  tokensWaiting: readonly string[],
  sessions: readonly Session[]
): LinkedPrototypeRow[] {
  const rows = linkedPrototypes(entries.filter(isEditable), system, tokensWaiting).map(
    ({ prototype, relation, tokensWaiting: waits }): LinkedPrototypeRow => {
      const { session, status, statusWord, hasSession, name } = studioRow(prototype, sessions)
      const state: LinkedState = relation === 'changed' ? 'changed' : waits ? 'tokens-waiting' : 'current'
      const title = hasSession ? session : m().studio.noSession
      return { id: prototype.id, name, state, session: title, status, statusWord, hasSession }
    }
  )
  return rows.sort((a, b) => ORDER[a.state] - ORDER[b.state] || a.name.localeCompare(b.name))
}

/** „n nicht übernommen“ in der Leiste: die Prototypen mit „Designsystem geändert“. */
export function pendingCount(rows: readonly Pick<LinkedPrototypeRow, 'state'>[]): number {
  return rows.filter(({ state }) => state === 'changed').length
}

/**
 * Steht statt der Seite „Musterseite fehlt“ (D29)? Wenn der Ordner des
 * Fensters keine `preview.html` hat und die Seite nicht lädt. Mit Session
 * kann sie im Worktree schon stehen (S12, D22): dann zeigt der Tab sie,
 * solange er sie laden kann.
 */
export function specimenMissing(
  system: Pick<DesignSystemEntry, 'hasPreview'>,
  hasSession: boolean,
  loads: boolean
): boolean {
  return !system.hasPreview && (!hasSession || !loads)
}

/**
 * Die Verweiszeile eines Auftrags (D12): die Designdatei des verknüpften
 * Designsystems (`referencedDesignSystem`); keine für ein unbekanntes Designsystem.
 */
export function handoffDesignFile(
  prototype: Pick<Editable, 'designSystem' | 'prototypeKind'> | undefined,
  systems: readonly DesignSystemEntry[]
): string | undefined {
  const id = referencedDesignSystem(prototype)
  const system = id && systems.find((one) => one.id === id)
  return system ? designFileOf(system) : undefined
}

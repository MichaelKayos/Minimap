import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { SessionRead } from '../../shared/claude-data/usage-session'
import type { EpicSessions } from '../../shared/workflow/epic-sessions'
import type { MachineLabel } from '../../shared/costs/team-snapshot'
import type { PriceEdit } from '../../shared/costs/price-edit'
import type { PriceRead } from '../../shared/costs/price-file'
import type { PRICE_WRITE_REASONS } from '../../shared/contract/costs'
/** Die zuletzt bekannte Zuordnung einer Session (kosten/04 rechnet sie, das Kostenbuch merkt sie sich). */
export interface SessionLinks {
  tickets: string[]
  features: string[]
  epics: string[]
}

/** Der gelesene Inhalt der Datei. */
export interface CostBookContent {
  sessions: Record<string, SessionRead>
  links: Record<string, SessionLinks>
  rebuiltAt?: string
}

export interface EpicSessionLinks {
  /** Je Epic die verknüpften Sessions der Umgebung; ohne lesbare Datei keine. Auch gelöschte Epics stehen darin. */
  of(environment: AbsolutePath): EpicSessions
  /** Verknüpft die Session mit dem Epic; schon verknüpft gilt als gespeichert. */
  link(environment: AbsolutePath, epic: string, sessionId: SessionId): { kind: 'saved' | 'failed' }
}

type Read<T> = { ok: true; value: T } | { ok: false; reason: 'io' | 'corrupt' | 'unsupported-version' }
export type PriceWrite = { kind: 'saved' } | { kind: 'failed'; reason: (typeof PRICE_WRITE_REASONS)[number] }
export interface CostProfile {
  readBook(environment: string): Read<{ content: CostBookContent; dropped: boolean }>
  saveBook(environment: string, value: CostBookContent): 'stored' | 'newer' | 'io'
  readPrices(): Read<PriceRead>
  editPrices(edit: PriceEdit): PriceWrite
  machine(): Read<Partial<MachineLabel>>
  saveMachine(value: MachineLabel): boolean
  epics: EpicSessionLinks
}

import { absolutePathSchema, type AbsolutePath, type SessionId } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import type { HandoffRecord } from '../../shared/studio/handoff'
import * as v from 'valibot'

export interface StudioAssignments {
  /** Die Zuordnungen einer Umgebung; ohne lesbare Datei keine. */
  of(environment: AbsolutePath): Record<string, SessionId>
  /** Ordnet einem Prototyp eine Session zu; `undefined` hebt die Zuordnung auf. Wirft, wenn die Datei nicht geht. */
  assign(
    environment: AbsolutePath,
    prototype: string,
    session: SessionId | undefined,
    expected?: SessionId | null
  ): 'assigned' | 'changed' | 'failed'
}

export interface HandoffJournal {
  /** Die Einträge einer Umgebung, der jüngste zuerst; ohne lesbare Datei keine. */
  of(environment: AbsolutePath): HandoffRecord[]
  /** Legt einen Eintrag an oder ersetzt ihn. `failed`: Die Datei ließ sich nicht schreiben. */
  put(environment: AbsolutePath, record: HandoffRecord): { ok: true } | Refused<'failed'>
  /**
   * Ändert einen Eintrag am Stand der Datei, nicht an einem gelesenen; ohne
   * Eintrag nichts (design-studio/18). Behält `updatedAt` und damit die Reihenfolge.
   */
  patch(
    environment: AbsolutePath,
    id: string,
    change: (record: HandoffRecord) => HandoffRecord
  ): { ok: true } | Refused<'failed'>
}

export const toolSessionSchema = v.object({
  key: v.pipe(v.string(), v.regex(/^[a-z0-9-]{1,64}$/)),
  environment: absolutePathSchema,
  root: absolutePathSchema
})
export type ToolSession = v.InferOutput<typeof toolSessionSchema>

interface RuleChoice {
  gap: number
  revision: number
}

export interface StudioProfile {
  // Nur Altprofile aus der ersten Auslieferung haben noch keine gebundene Definition.
  activeRule(environment: AbsolutePath): (RuleChoice & { definition?: string }) | undefined
  selectRule(environment: AbsolutePath, choice: (RuleChoice & { definition: string }) | null): boolean
  journal: HandoffJournal
  assignments: StudioAssignments
  sessions(): Record<string, ToolSession>
  remember(session: SessionId, entry: ToolSession): boolean
}

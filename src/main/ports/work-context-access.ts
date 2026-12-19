/**
 * Port „Arbeitsstände“, Teil Zugriffe (M15, Ticket 51): Abschnittsrechte und Freigaben eines
 * Stands lesen und ändern, und die zentrale Prüfung (`shared/work-contexts/access.ts`) mit den
 * gespeicherten Freigaben ausführen. Lesen und Ändern im Hauptteil (`work-context-store.ts`) nehmen
 * dieselbe Prüfung mit `as` in derselben Transaktion vor: Ein Widerruf wirkt vor der nächsten Aktion.
 */
import * as v from 'valibot'
import {
  ACCESS_PURPOSES,
  accessStateSchema,
  grantSchema,
  newGrantSchema,
  recipientSchema,
  sectionRightSchema,
  type AccessPurpose,
  type AccessState,
  type Grant,
  type NewGrant,
  type Recipient,
  type SectionRight
} from '../../shared/work-contexts/access'
import { idSchema } from '../../shared/work-contexts/model'
import type { StoreReply } from './work-context-store'

/** Wer zugreift und wann; der Bestand prüft damit in derselben Transaktion wie die Wirkung. */
export interface AccessScope {
  recipient: Recipient
  at: number
}
export const accessScopeSchema = v.object({
  recipient: recipientSchema,
  at: v.pipe(v.number(), v.safeInteger(), v.minValue(0))
})

type ContextOp<K extends string, T = object> = { op: K; projectId: string; id: string } & T
export type AccessRequest =
  | ContextOp<'access'>
  | ContextOp<'set-section-right', { right: SectionRight; at: number }>
  | ContextOp<'grant', { grant: NewGrant; at: number }>
  | ContextOp<'revoke', { grantId: string; at: number }>
  | ContextOp<'check', { as: AccessScope; purpose: AccessPurpose; section?: string | undefined }>

const effect = v.object({ effect: v.picklist(['disclose', 'propose', 'apply', 'confirm']) })

type Reply<T> = Promise<StoreReply<T>>

export interface WorkContextAccessStore {
  /** Abschnittsrechte und alle Freigaben des Stands, auch widerrufene. */
  access(projectId: string, id: string): Reply<AccessState>
  /** Setzt die Rechte eines Abschnitts; andere Abschnitte und andere Stände bleiben unverändert. */
  setSectionRight(projectId: string, id: string, right: SectionRight): Reply<AccessState>
  /** Erteilt eine Freigabe mit neuer ID. */
  grant(projectId: string, id: string, grant: NewGrant): Reply<Grant>
  /** Widerruft endgültig; ein schon widerrufener Eintrag behält seinen Zeitpunkt. */
  revoke(projectId: string, id: string, grantId: string): Reply<Grant>
  /** Die Entscheidung der zentralen Prüfung mit den heutigen Rechten, etwa für Suche oder Vergleich. */
  check(
    projectId: string,
    id: string,
    as: AccessScope,
    purpose: AccessPurpose,
    section?: string
  ): Reply<v.InferOutput<typeof effect>['effect']>
}

type InContext = <I, T>(
  projectId: string,
  id: string,
  input: [v.GenericSchema<unknown, I>, unknown] | undefined,
  request: (input: I) => AccessRequest,
  schema: v.GenericSchema<unknown, T>
) => Reply<T>

/** Die Methoden des Zugriffsteils über die gemeinsame Prüfung des Hauptteils an der Portgrenze. */
export function accessMethods(inContext: InContext, now: () => number): WorkContextAccessStore {
  const question = v.object({
    as: accessScopeSchema,
    purpose: v.picklist(ACCESS_PURPOSES),
    section: v.optional(sectionRightSchema.entries.section)
  })
  return {
    access: (projectId, id) =>
      inContext(projectId, id, undefined, () => ({ op: 'access', projectId, id }), accessStateSchema),
    setSectionRight: (projectId, id, right) =>
      inContext(
        projectId,
        id,
        [sectionRightSchema, right],
        (input) => ({ op: 'set-section-right', projectId, id, right: input, at: now() }),
        accessStateSchema
      ),
    grant: (projectId, id, grant) =>
      inContext(
        projectId,
        id,
        [newGrantSchema, grant],
        (input) => ({ op: 'grant', projectId, id, grant: input, at: now() }),
        grantSchema
      ),
    revoke: (projectId, id, grantId) =>
      inContext(
        projectId,
        id,
        [idSchema, grantId],
        (input) => ({ op: 'revoke', projectId, id, grantId: input, at: now() }),
        grantSchema
      ),
    check: async (projectId, id, as, purpose, section) => {
      const reply = await inContext(
        projectId,
        id,
        [question, { as, purpose, ...(section === undefined ? {} : { section }) }],
        (input) => ({ op: 'check', projectId, id, ...input }),
        effect
      )
      return 'value' in reply ? { value: reply.value.effect } : reply
    }
  }
}

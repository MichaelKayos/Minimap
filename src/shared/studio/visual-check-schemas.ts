/**
 * Die Schemas, die die Prüfspalte über `visual-check` braucht (erweiterungen/36): ID eines Prototyps, aufgelöste
 * Quelle und Freigabe des Prüftabs. Sie stehen hier statt in den Vertragsdateien des Studios, damit der Katalog der
 * Fähigkeiten (Kern) die Verträge nicht importiert und die Probe „Entfernen“ sie mit dem Studio löschen kann.
 */
import * as v from 'valibot'
import { schemaOf } from '../contract/define'
import { path } from '../contract/values'
import type { Refused } from '../file-problem'
import { APPROVAL_ENDS, checkScopeSchema, type CheckTabState } from './check-tab'
import { isStudioId } from './ids'

export const prototypeId = v.pipe(
  v.string(),
  v.check((id) => isStudioId('pr', id))
)

/**
 * Wogegen die Quelle eines Prototyps gilt (S12): eine Datei unter einer Wurzel (`session`: Ordner der Session,
 * `window`: Ordner des Fensters), oder eine Dev-URL. `none`: ohne Quelle.
 */
export type ResolvedSource =
  | { kind: 'file'; root: string; path: string; where: 'session' | 'window' }
  | { kind: 'url'; url: string }
  | { kind: 'none' }
export const resolvedSource = schemaOf<ResolvedSource | Refused<'gone'>>()(
  v.union([
    v.object({ kind: v.literal('file'), root: path, path, where: v.picklist(['session', 'window']) }),
    v.object({ kind: v.literal('url'), url: path }),
    v.object({ kind: v.literal('none') }),
    v.object({ reason: v.literal('gone') })
  ])
)

export const checkTabStateSchema = schemaOf<CheckTabState | null>()(
  v.nullable(
    v.object({
      session: v.string(),
      tabId: v.string(),
      scope: checkScopeSchema,
      state: v.picklist(['active', 'ended']),
      expiresAt: v.number(),
      end: v.optional(v.picklist(APPROVAL_ENDS))
    })
  )
)

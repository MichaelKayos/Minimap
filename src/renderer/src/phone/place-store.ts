/**
 * Was ein Neuladen übersteht: der Weg durch die Ansichten und nicht abgeschickte Texte. Im `sessionStorage`, also nur
 * für diesen Tab; mit dem Zugang verschwindet es.
 */
import * as v from 'valibot'
import { MESSAGE_LIMIT, remoteRow } from '../../../shared/remote'
import { remoteInboxRow } from '../../../shared/remote/inbox'
import { remotePull } from '../../../shared/remote/pulls'
import { pullTabs, tabs } from './route'

const drafts = v.array(v.tuple([v.string(), v.pipe(v.string(), v.maxLength(MESSAGE_LIMIT))]))
const place = v.object({
  // Ein Weg aus einer älteren Fassung der Seite nimmt die Texte nicht mit.
  routes: v.fallback(
    v.array(
      v.object({
        tab: v.picklist(tabs),
        session: v.exactOptional(remoteRow),
        form: v.exactOptional(v.literal(true)),
        idea: v.exactOptional(v.literal(true)),
        from: v.exactOptional(v.object({ projectId: v.string() })),
        draft: v.exactOptional(v.literal(true)),
        map: v.exactOptional(v.literal(true)),
        pull: v.exactOptional(remotePull),
        part: v.exactOptional(v.picklist(pullTabs)),
        inbox: v.exactOptional(remoteInboxRow),
        agents: v.exactOptional(v.literal(true)),
        agent: v.exactOptional(v.object({ project: v.string(), id: v.exactOptional(v.string()) }))
      })
    ),
    []
  ),
  /** Je Session und je Formular. */
  drafts,
  orders: drafts
})
type Place = v.InferOutput<typeof place>

const KEY = 'minimap-place'
const nothing = (): Place => ({ routes: [], drafts: [], orders: [] })

export function storedPlace(): Place {
  try {
    const read = v.safeParse(place, JSON.parse(sessionStorage.getItem(KEY) ?? ''))
    return read.success ? read.output : nothing()
  } catch {
    return nothing()
  }
}

export function storePlace(value: Place): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(value))
  } catch {
    // Behält der Browser nichts, beginnt die Seite nach dem Neuladen von vorn.
  }
}

export function forgetPlace(): void {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Ohne Speicher gibt es auch nichts zu vergessen.
  }
}

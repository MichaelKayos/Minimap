/**
 * Das Whiteboard einer startenden Session (app-whiteboards/06): Es gibt immer nur einen Start im Vollbild, und was auf ihm
 * gezeichnet wurde, zieht zur Session, sobald sie da ist. Kommt keine, ist die Zeichnung fort.
 */
import { defineStore } from 'pinia'
import { watch } from 'vue'
import type { SessionId } from '../../../shared/brands'
import { paneIdOf } from '../../../shared/pane'
import { united } from '../../../shared/whiteboard/board'
import { usePageKey } from '../composables/use-page-key'
import { single } from '../frame/layout'
import { contentsOf } from '../frame/view-history'
import { pageKey, type Page } from '../whiteboard/page'
import { useNewSessionStore } from './new-session'
import { useTerminalsStore } from './terminals'
import { useWhiteboardStore } from './whiteboard'

const STARTING = pageKey({ view: { kind: 'starting' } })

export const useWhiteboardStartStore = defineStore('whiteboardStart', () => {
  const store = useWhiteboardStore()
  const terminals = useTerminalsStore()
  const { current, keyOf } = usePageKey()

  /** Die Seite mit der Session: die vordere, wenn sie darin steht, sonst die Session allein. */
  function pageOf(id: SessionId): Page {
    const shown = contentsOf(current.value.view).some((content) => content.kind === 'session' && content.id === id)
    if (shown) return current.value
    return { view: { kind: 'open', layout: single(paneIdOf(1), { kind: 'session', id, reading: false }) } }
  }

  useNewSessionStore().onSessionLaunched((id) => {
    const drawn = store.boardOf(STARTING)
    // Ein Start neben dem Vollbild lässt dessen Zeichnung, wo sie ist.
    if (!drawn || terminals.newSession) return
    const to = keyOf(pageOf(id))
    const there = store.boardOf(to)
    if (there) store.draw(to, united(there, drawn))
    store.move(STARTING, to)
  })
  watch(
    () => terminals.newSession,
    (starting) => {
      if (!starting) store.forget(STARTING)
    }
  )
  return {}
})

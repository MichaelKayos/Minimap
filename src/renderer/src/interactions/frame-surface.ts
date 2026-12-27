/**
 * Die Fläche des App-Rahmens (agent-driven-interactions/04, 09, 28): ob sie lädt, ob ein Baustein gesperrt ist, und
 * ihre Wörter, wenn kein Gast da ist.
 */
import type { FrameItem } from '../../../shared/interactions/frame'
import type { InteractionMessages } from '../../../shared/i18n/de/interactions'

interface SurfaceState {
  elsewhere: boolean
  failure: string | undefined
}

/** Die Beschriftung der Fläche, warum kein Gast da ist (anderes Fenster, beendet, nicht verfügbar) und der Rückweg. */
export function surfaceWordsOf(
  item: FrameItem,
  state: SurfaceState,
  words: InteractionMessages
): { label: string; unavailable: string; reopen: string } {
  return {
    label: item.block ? words.block[item.block] : words.page,
    unavailable: unavailableWordOf(item, state, words),
    reopen: words[state.elsewhere ? 'reopen' : 'reload']
  }
}

function unavailableWordOf(item: FrameItem, state: SurfaceState, words: InteractionMessages): string {
  if (state.elsewhere) return words.elsewhere
  if (item.guestEnded) return words.pageEnded[item.guestEnded]
  return state.failure ?? words.pageUnavailable
}

/** Ein Quiz übt lokal, solange es veröffentlicht ist (Ticket 28); jeder andere Baustein nur bei offener Frage. */
export const quickLockedOf = (item: FrameItem, locked: boolean, open: boolean): boolean =>
  locked || !(open || (item.quiz && item.state === 'published'))

/** Lädt: Der Gast öffnet noch, oder sein Dokument ist nicht fertig; solange bleibt seine Ansicht weg. */
export const surfaceLoadingOf = (item: FrameItem, local: boolean, tabId: string | false | undefined): boolean =>
  !local && (tabId === undefined || (tabId !== false && item.guestReady === false))

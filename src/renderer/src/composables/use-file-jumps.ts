import { shallowRef } from 'vue'
import type { PaneId } from '../../../shared/pane'
import type { Pane } from '../frame/layout'
import type { LineTarget } from '../preview/line-target'

interface Jump extends LineTarget {
  path: string
}

/** Einmalige Sprünge leben nur so lange wie die Vorschau des Felds. */
export function useFileJumps() {
  const jumps = shallowRef<ReadonlyMap<PaneId, Jump>>(new Map())
  function queueJump(pane: PaneId, path: string, target: LineTarget) {
    jumps.value = new Map(jumps.value).set(pane, { ...target, path })
  }
  /** Der Sprung, der im Feld auf seine Vorschau wartet. */
  function jumpOf(pane: PaneId): Jump | undefined {
    return jumps.value.get(pane)
  }

  /**
   * Sprünge, deren Feld gegangen ist oder eine andere Datei zeigt, verfallen:
   * Sonst spränge die Datei später, wieder geladen, zu einer alten Zeile.
   */
  function dropStaleJumps(retained: Pane[]): void {
    if (!jumps.value.size) return
    const shown = new Map(retained.map(({ id, content }) => [id, content]))
    const kept = [...jumps.value].filter(([pane, { path }]) => {
      const content = shown.get(pane)
      return content?.kind === 'file' && content.path === path
    })
    if (kept.length < jumps.value.size) jumps.value = new Map(kept)
  }

  /** Die Vorschau hat den Sprung ausgeführt oder verworfen: Er gilt nur einmal. */
  function takeJump(pane: PaneId, jump: Jump): void {
    if (jumps.value.get(pane) !== jump) return
    const rest = new Map(jumps.value)
    rest.delete(pane)
    jumps.value = rest
  }

  return { queueJump, jumpOf, takeJump, dropStaleJumps }
}

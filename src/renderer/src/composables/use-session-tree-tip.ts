import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import type { Session } from '../../../shared/session'
import type { TreeRow as AnyTreeRow } from '../sessions/session-tree'
import { tipSpot, tipTop } from '../sessions/session-tree-tip'

type TreeRow = AnyTreeRow<Session>

/** So lange stehen Maus oder Fokus auf einer Zeile, bis ihr Tooltip kommt. */
const TIP_DELAY_MS = 500

interface TreeTipDeps {
  rowOf: (key: string | undefined) => TreeRow | undefined
  /** Ein offenes Kontextmenü lässt keinen Tooltip zu. */
  menuOpen: () => boolean
  shellWord: (id: string) => string
}

/**
 * Der Tooltip einer Zeile im Session-Baum (SessionTreeTip.vue, Vorlage `tipBox`):
 * kommt nach kurzem Verweilen von Maus oder Tastaturfokus, bleibt im Fenster
 * und geht beim Rollen oder wenn die Zeile wegfällt.
 */
export function useSessionTreeTip({ rowOf, menuOpen, shellWord }: TreeTipDeps) {
  /** Nur die Stelle; was der Tooltip zeigt, kommt live aus der Zeile. */
  const tip = ref<{ key: string; top: number; left: number }>()
  const tipBox = useTemplateRef<{ height: () => number | undefined }>('tipBox')
  /** Jede Zeile hat einen Tooltip, nur „n beendet“ nicht: Ihr Text sagt schon alles. */
  const tipNodeOf = (row: TreeRow | undefined) => (row && row.node.kind !== 'fold' ? row.node : undefined)
  const tipNode = computed(() => tipNodeOf(rowOf(tip.value?.key)))
  /** Der Zustand der Shell im Tooltip, als Wort. */
  const tipShellWord = computed(() => (tipNode.value?.kind === 'shell' ? shellWord(tipNode.value.shell.id) : undefined))
  let tipTimer: ReturnType<typeof setTimeout> | undefined

  // Fällt die Zeile weg (archiviert, gefiltert), geht ihr Tooltip mit.
  watch(tipNode, (node) => {
    if (tip.value && !node) hideTip()
  })

  function scheduleTip(row: TreeRow, element: HTMLElement | null): void {
    clearTimeout(tipTimer)
    if (tip.value?.key !== row.node.key) tip.value = undefined
    if (!tipNodeOf(row) || !element || menuOpen()) return
    const key = row.node.key
    tipTimer = setTimeout(() => {
      // Nur, wenn die Zeile noch da ist und Maus oder Fokus noch auf ihr stehen.
      if (!element.isConnected || !(element.matches(':hover') || element === document.activeElement)) return
      tip.value = { key, ...tipSpot(element.getBoundingClientRect(), window.innerWidth) }
      void nextTick(keepTipOnScreen)
    }, TIP_DELAY_MS)
  }

  /** Der Tooltip bleibt im Fenster. */
  function keepTipOnScreen(): void {
    const height = tipBox.value?.height()
    if (!tip.value || !height) return
    const top = tipTop(tip.value.top, height, window.innerHeight)
    if (top !== tip.value.top) tip.value = { ...tip.value, top }
  }

  /** Rollen schließt einen sichtbaren Tooltip; ein wartender bleibt (Fokus mit Pfeiltasten rollt mit). */
  function scrolled(): void {
    if (tip.value) hideTip()
  }

  function hideTip(): void {
    clearTimeout(tipTimer)
    tip.value = undefined
  }

  onBeforeUnmount(() => clearTimeout(tipTimer))

  return { tip, tipNode, tipShellWord, scheduleTip, scrolled, hideTip }
}

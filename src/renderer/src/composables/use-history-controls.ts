import { nextTick, watch } from 'vue'
import { api } from '../app/api'
import { useManualStore } from '../stores/manual'
import { useViewHistoryStore } from '../stores/view-history'
import { directionOfButton, keyBelongsToTerminal } from '../frame/history-keys'
import { useDomEvent } from './use-dom-event'
import { useKeys, type KeyContext } from './use-keys'

/** Titelzeile, Tasten und Maustasten bedienen im Startfenster denselben Verlauf wie in der Umgebung. */
export function useHistoryControls() {
  const history = useViewHistoryStore()
  const manual = useManualStore()
  let origin: Element | null = null
  // Beim Öffnen vor dem Sperren der Arbeitsansicht merken, beim Schließen erst nach dem Entsperren fokussieren.
  const visible = () => manual.visible
  watch(
    visible,
    (open) => {
      if (open) origin = document.activeElement
    },
    { flush: 'sync' }
  )
  watch(
    visible,
    async (open) => {
      if (open) return
      const target = origin
      origin = null
      // Auch v-show (MainPages und Startseite) setzt display erst in einem nachgelagerten Hook zurück.
      await nextTick()
      if (!manual.visible && target instanceof HTMLElement && target.isConnected) target.focus({ preventScroll: true })
    },
    { flush: 'post' }
  )
  // Die Kürzel gelten im ganzen Fenster, außer ein Overlay liegt darüber (`useWindowKey`) oder das Terminal hat den Fokus.
  const go =
    (direction: 'back' | 'forward') =>
    ({ target }: KeyContext): boolean => {
      if (keyBelongsToTerminal(target, api.host)) return false
      void history[direction]()
      return true
    }
  useKeys({ 'history-back': go('back'), 'history-forward': go('forward') })
  // Die Maustasten „Zurück“ und „Vor“; ohne `preventDefault` ginge Chromium selbst „zurück“.
  const onMouseup = (event: MouseEvent): void => {
    const direction = directionOfButton(event.button)
    if (!direction) return
    event.preventDefault()
    void history[direction]()
  }

  useDomEvent('window', 'mouseup', onMouseup)
}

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
  watch(
    () => manual.visible,
    (visible) => {
      if (visible) origin = document.activeElement
      else {
        const target = origin
        origin = null
        void nextTick(() => {
          if (!manual.visible && target instanceof HTMLElement && target.isConnected)
            target.focus({ preventScroll: true })
        })
      }
    },
    { flush: 'sync' }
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

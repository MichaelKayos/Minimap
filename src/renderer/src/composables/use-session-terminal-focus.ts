import { computed, watch } from 'vue'
import type { SessionId } from '../../../shared/brands'
import { useDialogsStore } from '../stores/dialogs'
import { useDragStore } from '../stores/drag'
import { useOverlaysStore } from '../stores/overlays'
import { useViewStore } from '../stores/view'
import { dialogKeepsKeys, focusStep, holdsFocus, menuToRelease } from '../terminal/terminal-focus'
import { useTerminalFocus } from './use-terminal-intent'

/** Wo das Terminal einer Session steht (die Props von `TerminalPane.vue`). */
interface FocusPlace {
  sessionId: SessionId
  fullscreen: boolean
  sidebarActive?: boolean | undefined
  target?: HTMLElement | undefined
}

/** Das Terminal und sein Zustand, soweit es um die Tastatur geht. */
interface FocusTerminal {
  terminal: { element?: HTMLElement | undefined; focus(): void; blur(): void }
  fit: () => void
  /** Dieses Terminal ist noch das aktuelle seiner Session. */
  current: () => boolean
  /** `claude attach` ist zu Ende. */
  ended: () => boolean
}

/**
 * Wem die Tastatur gehört, wenn das Terminal einer Session sie nehmen könnte (infrastructure/27, aus
 * `use-session-terminal.ts`): nur im Vollbild und in der geteilten Ansicht nur der aktiven Hälfte;
 * die ersten Schritte, „Umbenennen“, die Suche, die Auswahl beim Ziehen und Overlays behalten sie.
 * Entschieden wird in `focusStep`; jeder Wechsel dieser Lage ist ein neuer Fokuswunsch.
 */
export function useSessionTerminalFocus(place: FocusPlace, mount: FocusTerminal) {
  const dialogs = useDialogsStore()
  const drag = useDragStore()
  const overlays = useOverlaysStore()
  const mainView = useViewStore()
  /** „Umbenennen“ und die Suche behalten die Tastatur: Das Terminal nimmt sie ihnen nicht. */
  const holdsKeys = computed(() => dialogKeepsKeys(dialogs.open?.kind))
  const hasKeys = computed(() => place.sidebarActive ?? mainView.hasKeys(place.sessionId))

  /** Tastatur nur im Vollbild. */
  function activate(): void {
    const { terminal } = mount
    if (!mount.current() || !terminal.element) return
    if (place.fullscreen) mount.fit()
    const step = focusStep({
      fullscreen: place.fullscreen,
      // In der geteilten Ansicht gehört die Tastatur nur der aktiven Hälfte.
      hasKeys: hasKeys.value,
      paneHolds: () => holdsFocus(place.target?.closest('.fullscreen'), '.start-steps'),
      dialogHolds: holdsKeys.value,
      pickerOpen: drag.pickerOpen,
      covered: overlays.covered
    })
    if (step === 'blur') terminal.blur()
    else if (step === 'focus') terminal.focus()
  }

  const focus = useTerminalFocus(
    [
      () => place.fullscreen,
      () => place.target,
      () => place.sessionId,
      holdsKeys,
      () => drag.pickerOpen,
      () => overlays.top?.id,
      () => (place.sidebarActive === undefined ? mainView.activePane : undefined),
      hasKeys,
      mount.current,
      mount.ended
    ],
    activate
  )

  /**
   * Nach „Umbenennen …“ und „Beenden …“ aus ⋯ dieses Feldes landet das Weitertippen wieder in der Session
   * (`menuToRelease`).
   */
  watch(
    () => dialogs.open?.kind === 'rename' || !!dialogs.question,
    (asking) => {
      if (asking) return
      const state = { fullscreen: place.fullscreen, hasKeys: hasKeys.value, covered: overlays.covered }
      const menu = menuToRelease(state, place.target?.closest('.fullscreen'))
      if (!menu) return
      menu.blur()
      void focus.afterMove()
    },
    { flush: 'post' }
  )

  return {
    ...focus,
    hasKeys,
    /** Ein Overlay liegt über allem. */
    covered: () => overlays.covered
  }
}

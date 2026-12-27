/**
 * Was ein Agent mit der Stufe Steuern in diesem Fenster zeigen will (agenten-zugriff/10, E5). Hat der Nutzer die Hände
 * frei (`use-calm-window.ts`), wechselt die Ansicht, auf seinen eigenen Wegen und mit einem Schritt im Verlauf. Sonst
 * steht ein leiser Vorschlag mit „Öffnen“ da: höchstens einer, der neueste ersetzt den vorigen. Er geht mit „Öffnen“, „Verwerfen“, wenn
 * er überholt ist und wenn der Aufrufer nicht mehr steuern darf.
 *
 * Ein Vorschlag statt des Wechsels steht auch da, wenn der Wechsel mehr täte als zeigen: eine Session anhängen, in ein
 * anderes Fenster gehen, nach Ungespeichertem fragen. Nichts hier führt zu „Zugriff erteilen“ oder „Vorab erteilt“.
 */
import { defineStore } from 'pinia'
import { computed, shallowRef, watch } from 'vue'
import type { OpeningAction, SteerAction, SteerAnswer, SteerCaller } from '../../../shared/agent-api/steering'
import { holderKey } from '../../../shared/agent-api/caller'
import { api } from '../app/api'
import { holdsKeys, useCalmWindow } from '../composables/use-calm-window'
import { followOnce } from '../composables/use-followers'
import { useSteeredViews } from '../composables/use-steered-views'
import { reportError } from '../errors/report-error'
import type { View } from '../frame/view-history'
import { useAgentAccessStore } from './agent-access'
import { useAgentMarksStore } from './agent-marks'
import { useDialogsStore } from './dialogs'
import { useDragStore } from './drag'
import { useOverlaysStore } from './overlays'
import { useViewStore } from './view'

interface Suggestion {
  action: OpeningAction
  caller: SteerCaller
  /** Die Ansicht, als er kam: „Zurück“ gilt nur von dort. */
  from: View
}

/** So lange nimmt „Öffnen“ nichts an, nachdem unter dem Zeiger ein anderes Ziel erschien. */
export const SETTLE_MS = 600

export const useAgentSteeringStore = defineStore('agent-steering', () => {
  const view = useViewStore()
  const views = useSteeredViews()
  const marks = useAgentMarksStore()
  const access = useAgentAccessStore()
  const overlays = useOverlaysStore()
  const dialogs = useDialogsStore()
  const drag = useDragStore()
  const { listen, calm, switched } = useCalmWindow()

  const suggestion = shallowRef<Suggestion>()
  /** Seit wann dieses Ziel hier steht. */
  let changedAt = -Infinity
  /** Bis wann ein Klick noch dem Vorschlag gelten kann, der eben an dieser Stelle stand. */
  let shownUntil = -Infinity
  watch(
    suggestion,
    (_now, before) => {
      changedAt = performance.now()
      if (before) shownUntil = changedAt
    },
    { flush: 'sync' }
  )
  /** Steht oder stand eben ein Vorschlag (`ms`)? Eine Karte, die jetzt an seine Stelle rückt, nimmt keinen Klick an. */
  const suggestedWithin = (ms: number): boolean => !!suggestion.value || performance.now() - shownUntil < ms

  const target = computed(() => (suggestion.value ? views.label(suggestion.value.action) : ''))

  function dismiss(): void {
    suggestion.value = undefined
  }

  /** Überholt: Das Ziel ist schon zu sehen oder weg, oder „Zurück“ meinte eine andere Ansicht. */
  function overtaken({ action, from }: Suggestion): boolean {
    if (action.kind === 'back' && view.view !== from) return true
    return views.shown(action) || !views.exists(action)
  }
  const stale = computed(() => !!suggestion.value && overtaken(suggestion.value))
  watch(stale, (is) => is && dismiss(), { flush: 'sync' })
  function maySteer({ caller }: Suggestion): boolean {
    const key = holderKey(caller.holder)
    return access.access.grants.some(({ holder, level }) => level === 'control' && holderKey(holder) === key)
  }
  const steers = computed(() => !!suggestion.value && maySteer(suggestion.value))
  watch(steers, (is, was) => was && !is && dismiss(), { flush: 'sync' })

  /** Arbeitet der Nutzer gerade in diesem Fenster (E5)? */
  function busy(focused: boolean): boolean {
    // Ein Feld zählt auch ohne Fokus des Fensters: Dort schreibt der Nutzer weiter, wenn er zurückkommt.
    if (holdsKeys(document.activeElement)) return true
    // Hat das Fenster den Fokus, die Seite aber nicht, hat ihn ein Gast des Studios.
    if (focused && !document.hasFocus()) return true
    if (overlays.covered || dialogs.question || drag.dragging || drag.pickerOpen) return true
    return view.view.kind === 'starting' || view.page === 'settings' || !calm()
  }

  /** Derselbe Vorschlag noch einmal bleibt, wie er steht: Sonst nähme „Öffnen“ bei jeder Wiederholung nichts an. */
  function suggest(next: Suggestion): void {
    const now = suggestion.value
    const same =
      now?.from === next.from && JSON.stringify([now.action, now.caller]) === JSON.stringify([next.action, next.caller])
    if (!same) suggestion.value = next
  }

  /** `until`: Danach wartet niemand mehr auf die Antwort, und nichts darf sich mehr von selbst ändern. */
  async function open(
    action: OpeningAction,
    caller: SteerCaller,
    focused: boolean,
    until: number
  ): Promise<SteerAnswer> {
    if (!views.exists(action)) return views.missing(action)
    if (views.shown(action)) return 'shown'
    const { activeElement } = document
    const free = (): boolean => Date.now() < until && !busy(focused)
    const answer = free() ? await views.show(action, free) : 'needs-user'
    if (answer === 'shown') {
      switched(activeElement)
      // Ein älterer Vorschlag ist mit dem Wechsel überholt: Es gilt immer das Neueste.
      dismiss()
    }
    if (answer !== 'needs-user') return answer
    if (Date.now() < until) suggest({ action, caller, from: view.view })
    return 'suggested'
  }

  /** Nennt die Stelle ein Ticket oder eine Session, die es nicht gibt? */
  function gone({ ticket, session }: Omit<Extract<SteerAction, { kind: 'highlight' }>, 'kind'>): boolean {
    if (ticket !== undefined && !views.exists({ kind: 'ticket', ticket })) return true
    return session !== undefined && !views.exists({ kind: 'session', session })
  }

  async function highlight(place: Extract<SteerAction, { kind: 'highlight' }>): Promise<SteerAnswer> {
    const { kind: _kind, ...marked } = place
    if (gone(marked)) return 'not-found'
    if (overlays.covered || dialogs.question) return 'not-visible'
    return (await marks.mark(marked)) ? 'shown' : 'not-visible'
  }

  /**
   * Der Vorschlag, dem ein Druck auf „Öffnen“ jetzt gilt; ohne, solange er dort noch keine `SETTLE_MS` steht: Der Klick
   * galt dann dem, was vorher an der Stelle war.
   */
  const pressable = (): Suggestion | undefined =>
    performance.now() - changedAt < SETTLE_MS ? undefined : suggestion.value

  /** „Öffnen“ für den Vorschlag, der beim Druck dastand: derselbe Weg, als hätte der Nutzer das Ziel selbst gewählt. */
  async function accept(shown: Suggestion | undefined): Promise<void> {
    if (!shown) return
    if (suggestion.value === shown) dismiss()
    if (maySteer(shown) && !overtaken(shown)) await views.open(shown.action)
  }

  const follow = followOnce(() => [
    listen(),
    api.view.onSteer(({ requestId, action, caller, focused, until }) => {
      // Hing das Fenster, hat der Aufrufer seine Antwort schon.
      if (Date.now() >= until) return
      const done = action.kind === 'highlight' ? highlight(action) : open(action, caller, focused, until)
      done
        .then((answer) => api.view.steered({ requestId, answer }))
        // Ohne Antwort meldet der Hauptprozess dem Aufrufer nach seiner Frist `operation-failed`.
        .catch((error: unknown) => reportError('Ansicht für einen Agenten zeigen', error))
    })
  ])

  return { suggestion, target, suggestedWithin, pressable, accept, dismiss, follow }
})

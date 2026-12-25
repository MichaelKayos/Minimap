import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import type { HandoffReason, HandoffResult } from '../../../shared/contract/studio-handoffs'
import { receivesStudioFeedback } from '../../../shared/studio/session-target'
import { sessionByAnyId } from '../../../shared/session'
import {
  assignedNotes,
  emptyHandoffs,
  instructionOf,
  MAX_HANDOFF_ITEMS,
  type HandoffsSnapshot,
  type HandoffState
} from '../../../shared/studio/handoff'
import { STUDIO_ID_RANDOM_BYTES, studioId } from '../../../shared/studio/ids'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { m } from '../composables/use-i18n'
import { reportError } from '../errors/report-error'
import { handoffStrip, latestHandoff, newlyReviewed, noteResults, previewAction, runOutcomes } from '../studio/handoffs'
import { useBrowserTabsStore } from './browser-tabs'
import { useSessionsStore } from './sessions'
import { useStudioStore } from './studio'
import { useStudioNotesStore } from './studio-notes'
import { useTerminalsStore } from './terminals'

/** Die ID entsteht einmal mit der Vorschau, nicht je Klick (S7): Ein zweiter Klick legt nichts an. */
const newId = (): string => studioId('ho', Date.now(), crypto.getRandomValues(new Uint8Array(STUDIO_ID_RANDOM_BYTES)))

/**
 * Aufträge an die Session des Prototyps (design-studio/17, Q10, N2, N5): die
 * Vorschau über der Liste statt eines Dialogs, der Stand aus dem lokalen
 * Zustelljournal und die Aktionen „Senden“, „Zurückhalten“, „Verwerfen“ und
 * „Fortsetzen und senden“. Angelegt und getippt wird im Hauptprozess.
 */
export const useStudioHandoffsStore = defineStore('studio-handoffs', () => {
  const tabs = useBrowserTabsStore()
  const studio = useStudioStore()
  const sessions = useSessionsStore()
  const notes = useStudioNotesStore()
  const snapshot = shallowRef<HandoffsSnapshot>(emptyHandoffs())
  /** Die offene Vorschau: ihre ID und die Anweisung, wie der Nutzer sie gerade schreibt. */
  const preview = ref<{ id: string; instruction: string }>()
  const pending = ref(false)
  /** Warum das letzte Senden oder Zurückhalten nicht ging; nur, solange der Auftrag in dem Zustand ist, in dem das galt. */
  const problem = ref<HandoffReason>()
  /** Der Auftrag, zu dem `problem` gehört. */
  const problemOf = ref<string>()

  const prototype = computed(() => {
    const id = tabs.active?.chat ? undefined : tabs.active?.prototypeId
    const entry = studio.prototypes.find((one) => one.id === id)
    return entry?.kind === 'editable' ? entry : undefined
  })
  const session = computed(() => {
    const id = prototype.value?.session
    const target = id ? sessionByAnyId([...(sessions.sessions ?? [])], id) : undefined
    return target && receivesStudioFeedback(target) ? target : undefined
  })
  /** Die gewählten Rückmeldungen mit ihrer Nummer von jetzt, nur die des Prototyps. */
  const items = computed(() =>
    notes.selection.flatMap((id) => {
      const note = notes.find(id)
      return note && note.prototype === prototype.value?.id ? [{ note, no: notes.numbers.get(id) ?? '' }] : []
    })
  )
  const tooMany = computed(() => items.value.length > MAX_HANDOFF_ITEMS)
  const action = computed(() => previewAction(session.value))
  const canCreate = computed(() => !!session.value && items.value.length > 0)
  const assigned = computed(() => assignedNotes(snapshot.value.handoffs))
  const strip = computed(() => {
    const record = latestHandoff(snapshot.value.handoffs, prototype.value?.id)
    if (!record) return undefined
    const of = sessionByAnyId([...(sessions.sessions ?? [])], record.session)
    return { ...handoffStrip(record, of), session: record.session }
  })

  /** Je Rückmeldung die Agentennotiz und, wo sie zugewiesen bleibt, der Ausgang des Laufs (N3, N11). */
  const results = computed(() => noteResults(snapshot.value.handoffs, snapshot.value.files ?? []))
  const outcomes = computed(() => runOutcomes(snapshot.value.handoffs))
  /** Die eingefrorenen Kopien des Auftrags in der Zeile, je mit der Revision von jetzt (Auftragsdetail). */
  const stripItems = computed(() => {
    const id = strip.value?.id
    const file = snapshot.value.files?.find((one) => one.id === id)
    if (!file) return undefined
    return {
      missing: file.problem === 'missing',
      items: file.frozen.map((item) => ({ ...item, current: notes.find(item.note)?.revision }))
    }
  })

  const stateOf = (id: string | undefined): HandoffState | undefined =>
    snapshot.value.handoffs.find((record) => record.id === id)?.state

  function apply(next: HandoffsSnapshot): void {
    if (next.revision <= snapshot.value.revision) return
    const before = snapshot.value
    const stateBefore = stateOf(problemOf.value)
    snapshot.value = next
    if (stateOf(problemOf.value) !== stateBefore) problem.value = undefined
    // Ein neues Ergebnis lädt die Vorschau des Prototyps neu; der erste Stand nach dem Öffnen nicht.
    if (before.revision === 0) return
    const reload = newlyReviewed(before.handoffs, next.handoffs)
    for (const tab of tabs.tabs) if (tab.prototypeId && reload.has(tab.prototypeId)) tabs.sourceChanged(tab.id)
  }

  function open(): void {
    if (!canCreate.value || !prototype.value) return
    problem.value = undefined
    preview.value = { id: newId(), instruction: m().studio.handoff.defaultInstruction(prototype.value.name) }
  }

  function close(): void {
    preview.value = undefined
    problem.value = undefined
  }

  function setInstruction(text: string): void {
    if (preview.value) preview.value = { ...preview.value, instruction: text }
  }

  /**
   * Läuft schon eine Anfrage, geschieht nichts; gescheitert ist sie ein Grund, keine Ausnahme.
   * `clicked`: der Zustand beim Klick. Kam der neue Stand vor der Antwort „Nicht mehr da“, sagt er schon, was geschah.
   */
  async function run(
    id: string,
    request: () => Promise<HandoffResult>,
    what: string,
    clicked = stateOf(id)
  ): Promise<HandoffResult | undefined> {
    if (pending.value) return undefined
    pending.value = true
    problem.value = undefined
    problemOf.value = id
    try {
      const result = await request()
      if ('reason' in result && (result.reason !== 'gone' || stateOf(id) === clicked)) problem.value = result.reason
      return result
    } catch (error) {
      reportError(what, error)
      return undefined
    } finally {
      pending.value = false
    }
  }

  /** „Senden“, „Einreihen“ oder „Fortsetzen und senden“ aus der Vorschau. */
  async function send(): Promise<void> {
    const open = preview.value
    const target = session.value
    const instruction = instructionOf(open?.instruction ?? '')
    if (!open || !target || !prototype.value || !instruction || tooMany.value || !items.value.length) return
    const resume = action.value === 'resume'
    const result = await run(
      open.id,
      () =>
        api.studioHandoffs.send({
          id: open.id,
          prototype: prototype.value!.id,
          session: target.id,
          instruction,
          items: items.value.map(({ note, no }) => ({ note: note.id, version: note.version, no }))
        }),
      'Auftrag senden'
    )
    if (!result || 'reason' in result) return
    preview.value = undefined
    notes.checked = notes.checked.filter((id) => !items.value.some(({ note }) => note.id === id))
    if (resume) await resumeAndSend(open.id, target.id)
  }

  /** „Fortsetzen und senden“: setzt die Session nach `nextAccess` fort; der Auftrag geht hinaus, sobald sie frei ist. */
  async function resumeAndSend(id: string, sessionId = strip.value?.session): Promise<void> {
    // Vor dem Fortsetzen gelesen: Der Auftrag kann schon hinausgehen, bevor `deliver` fragt.
    const clicked = stateOf(id)
    if (sessionId) await useTerminalsStore().resume(sessionId)
    await deliver(id, clicked)
  }

  const deliver = (id: string, clicked?: HandoffState) =>
    run(id, () => api.studioHandoffs.deliver({ id }), 'Auftrag senden', clicked)
  const hold = (id: string) => run(id, () => api.studioHandoffs.hold({ id }), 'Auftrag zurückhalten')
  const discard = (id: string) => run(id, () => api.studioHandoffs.discard({ id }), 'Auftrag verwerfen')

  const follow = followOnce(() => {
    snapshot.value = emptyHandoffs()
    const stop = api.studioHandoffs.onSnapshot(apply)
    api.studioHandoffs.show().catch((error: unknown) => reportError('Aufträge zeigen', error))
    return [stop]
  })

  return {
    snapshot,
    preview,
    pending,
    problem,
    problemOf,
    prototype,
    session,
    items,
    tooMany,
    action,
    canCreate,
    assigned,
    strip,
    results,
    outcomes,
    stripItems,
    follow,
    open,
    close,
    setInstruction,
    send,
    resumeAndSend,
    deliver,
    hold,
    discard
  }
})

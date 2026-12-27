import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { ExchangeOutcome, ExchangePreview, ExchangeSelection } from '../../../shared/work-contexts/exchange'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import {
  expirePreview,
  onContextChanges,
  showReply,
  type ContextProblem as Problem
} from '../work-contexts/store-parts'
import { useWorkContextExchangeReconcileStore } from './work-context-exchange-reconcile'

/** Ein gescheiterter Aufruf gilt wie ein nicht nutzbarer Bestand. */
const unusable = { reason: 'storage' } as const

/**
 * Die Austauschfassung des geöffneten Stands (M15, Ticket 67). Der Nutzer wählt die Arbeitskopie und die
 * Teile; die Vorschau rechnet der Hauptprozess. Bestätigt wird nur die gezeigte Vorschau mit ihrer
 * Bindung. Ändern sich Inhalt, Rechte, Struktur oder Zustand des Stands, verwirft der Store die Vorschau:
 * Eine alte Vergleichsseite bleibt nach einem Entzug nicht stehen.
 */
export const useWorkContextExchangeStore = defineStore('work-context-exchange', () => {
  const id = ref<string>()
  const checkoutId = ref<string>()
  /** Die Auswahl; `undefined`, bis die erste Vorschau die zulässigen Abschnitte nennt. */
  const selection = shallowRef<ExchangeSelection>()
  const preview = shallowRef<ExchangePreview | null>(null)
  const outcome = shallowRef<ExchangeOutcome | null>(null)
  const problem = shallowRef<Problem | null>(null)
  const busy = ref(false)
  /** Ticket 68: Entfernen nicht mehr freigegebener Abschnitte gesondert bestätigt; gilt nur für eine Vorschau. */
  const withdraw = ref(false)
  /** Ticket 68: Die gezeigte Vorschau verschwand, weil sich der Stand änderte. */
  const stale = ref(false)
  const reconcile = useWorkContextExchangeReconcileStore()

  /** Ein anderer Stand oder ein anderes Ziel beginnt ohne Auswahl und Vorschau. */
  function open(context: string, target: string | undefined): void {
    if (id.value === context && checkoutId.value === target) return
    id.value = context
    checkoutId.value = target
    selection.value = undefined
    preview.value = null
    outcome.value = null
    problem.value = null
    withdraw.value = false
    stale.value = false
  }

  async function ask(context: string, target: string, chosen: ExchangeSelection) {
    const reply = await api.workContextExchange
      .preview({ id: context, checkoutId: target, selection: chosen })
      .catch(() => unusable)
    if (id.value !== context || checkoutId.value !== target) return undefined
    problem.value = 'value' in reply ? null : reply
    return 'value' in reply ? reply.value : undefined
  }

  /** Die Vorschau; ohne Auswahl zuerst alle zulässigen Abschnitte, keine Ableitung. */
  async function check(): Promise<void> {
    const context = id.value
    const target = checkoutId.value
    if (!context || !target) return
    busy.value = true
    outcome.value = null
    try {
      let chosen = selection.value
      if (!chosen) {
        const first = await ask(context, target, { sections: [], derivations: [] })
        if (!first) return
        chosen = { sections: first.choices.map((choice) => choice.section), derivations: [] }
        selection.value = chosen
      }
      preview.value = (await ask(context, target, chosen)) ?? null
      withdraw.value = false
      stale.value = false
    } finally {
      busy.value = false
    }
  }

  /** Wählt einen Teil ab oder hinzu; eine gezeigte Vorschau wird neu gerechnet. */
  function toggle(part: 'sections' | 'derivations', key: string): void {
    const current = selection.value ?? { sections: [], derivations: [] }
    const list = current[part].includes(key) ? current[part].filter((item) => item !== key) : [...current[part], key]
    selection.value = { ...current, [part]: list }
    if (preview.value) void check()
  }

  /** Schreibt genau die gezeigte Vorschau; danach gilt sie nicht mehr. */
  async function write(): Promise<void> {
    const context = id.value
    const target = checkoutId.value
    const shown = preview.value
    if (!context || !target || !shown || !selection.value) return
    busy.value = true
    try {
      const decisions = shown.reconcile && reconcile.exportDecisions(shown.reconcile)
      const input = {
        id: context,
        checkoutId: target,
        selection: selection.value,
        expect: shown.expect,
        ...(decisions && { decisions }),
        ...(withdraw.value && { withdraw: true })
      }
      const reply = await api.workContextExchange.write(input).catch(() => unusable)
      if (id.value !== context) return
      showReply({ preview, outcome, problem }, reply)
      if ('value' in reply && reply.value.kind === 'written') reconcile.exported()
    } finally {
      busy.value = false
    }
  }

  function cancel(): void {
    preview.value = null
  }

  /** Ein gelöschter Stand nimmt Auswahl, Vorschau und Ergebnis mit (Ticket 72.2). */
  function forget(context: string): void {
    if (id.value !== context) return
    open(context, undefined)
    id.value = undefined
  }

  const follow = followOnce(() => onContextChanges(expirePreview({ id, preview, stale })))

  return {
    id,
    checkoutId,
    selection,
    preview,
    outcome,
    problem,
    busy,
    withdraw,
    stale,
    open,
    check,
    toggle,
    write,
    cancel,
    forget,
    follow
  }
})

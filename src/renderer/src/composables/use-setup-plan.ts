import { computed, ref } from 'vue'
import type { Language } from '../../../shared/i18n'
import type { SetupPlan, SetupPlanItem } from '../../../shared/setup/model'
import { canChooseLanguage, isRootLocked, planArrival, planInput, rootToPlan } from '../setup/setup-state'
import { latest } from '../util/latest'

/** Wie lange nach dem letzten Tastendruck geprüft wird. */
const CHECK_DELAY_MS = 250

/** Was der Plan vom Hauptprozess und von der Uhr braucht; die Komponente reicht API und Timer herein. */
export interface SetupPlanServices {
  plan: (input: ReturnType<typeof planInput>) => Promise<SetupPlan>
  /** Startet einen Timer und gibt zurück, wie er abgebrochen wird. */
  setTimer: (run: () => void, ms: number) => () => void
  /** Ob gerade eingerichtet wird; dann bleibt die Sprache. */
  busy: () => boolean
}

/**
 * Der Plan im Dialog „Projekt einrichten“ (setup-onboarding/01 und 05, infrastructure/24): prüft den
 * Ticket-Ordner, sobald eine Weile nichts getippt wird, und nach einer anderen Sprache sofort.
 * Nur die letzte Antwort zählt. Die Liste des letzten tauglichen Plans bleibt stehen, während
 * ein neuer Pfad geprüft wird; die Vorbelegung (oder der Ordner aus `.minimap/workflow.json`)
 * kommt ins Feld.
 */
export function useSetupPlan(initialLanguage: Language, services: SetupPlanServices) {
  const root = ref('')
  const language = ref<Language>(initialLanguage)
  /** Der Haken für den Standard-Skill `minimap-tickets` (setup-onboarding/07): nicht vorbelegt. */
  const ticketsSkill = ref(false)
  const plan = ref<SetupPlan>()
  const items = ref<SetupPlanItem[]>([])
  const checking = ref(true)
  const loadFailed = ref(false)
  const locked = computed(() => isRootLocked(plan.value))
  const nextCheck = latest()
  let cancelPending: (() => void) | undefined

  async function load(wanted: string | undefined): Promise<void> {
    const isLatest = nextCheck()
    checking.value = true
    try {
      const latest = await services.plan(planInput(wanted, language.value, ticketsSkill.value))
      if (!isLatest()) return
      plan.value = latest
      loadFailed.value = false
      const arrival = planArrival(latest, wanted)
      if (arrival.items) items.value = arrival.items
      if (arrival.root !== undefined) root.value = arrival.root
    } catch {
      if (isLatest()) loadFailed.value = true
    } finally {
      if (isLatest()) checking.value = false
    }
  }

  /** Geprüft wird erst, wenn eine Weile nichts getippt wird; bis dahin gilt die Liste als veraltet. */
  function input(value: string): void {
    root.value = value
    checking.value = true
    cancelPending?.()
    cancelPending = services.setTimer(() => void load(value), CHECK_DELAY_MS)
  }

  /** Eine andere Sprache ändert Namen und Inhalte (etwa das erste Feature): neu planen. */
  function chooseLanguage(next: Language): void {
    if (!canChooseLanguage(next, language.value, services.busy())) return
    language.value = next
    cancelPending?.()
    void load(rootToPlan(locked.value, root.value))
  }

  /** Mit Haken zeigt der Plan die Ordner des Skills: neu planen. */
  function chooseTicketsSkill(next: boolean): void {
    if (next === ticketsSkill.value || services.busy()) return
    ticketsSkill.value = next
    cancelPending?.()
    void load(rootToPlan(locked.value, root.value))
  }

  function dispose(): void {
    cancelPending?.()
  }

  return {
    root,
    language,
    ticketsSkill,
    plan,
    items,
    checking,
    loadFailed,
    locked,
    load,
    input,
    chooseLanguage,
    chooseTicketsSkill,
    dispose
  }
}

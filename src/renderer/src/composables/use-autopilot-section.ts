/**
 * Der Abschnitt „Autopilot“ der Seite Einstellungen (app-rahmen/89, Entscheidungen 4 und 5): lädt beim Einhängen die
 * gespeicherte Konfiguration als Entwurf, und jede Änderung schreibt nach der Frist über `autopilot.apply`, beim
 * Verlassen des Abschnitts sofort (`useSaveSoon`). Der Schalter bleibt dabei, wie er gespeichert ist. Solange eine
 * Vorlage das Ticket in der Auslöserspalte ließe (Q76), schreibt der Abschnitt nichts; der Grund steht an der Vorlage.
 * Ohne Konfiguration des Workflows lässt sich das nicht prüfen: Bis sie da ist, zeigt der Abschnitt keine Felder,
 * sagt „Nicht geladen“ und schreibt nichts. Was beim Verlassen ungeschrieben bleibt (Fehlschlag, abgelehnte Vorlage),
 * zeigt kein Abschnitt mehr: Es steht im Protokoll (`useSaveSoon`); solange er zu sehen ist, ein Fehlschlag auch.
 *
 * Das Zustandswort des Abschnitts: „Nicht gespeichert“, solange eine abgelehnte Vorlage eine Änderung aufhält, der
 * Fehler, wenn das letzte Schreiben scheiterte, und „Nicht geladen“, wenn die Konfiguration nicht zu lesen war. Gilt
 * die Antwort eines älteren Schreibens, nachdem schon ein neues lief, zählt nur das neue.
 *
 * `autopilot.dialogOpen` meldet der Abschnitt nicht: Es lässt den Wächter auch ausgeschaltet lesen, damit der Dialog
 * seine Tickets zeigt (Q47). Der Abschnitt zeigt keine Tickets, und die Zahl neben „n ausgewählt“ rechnet das Fenster
 * selbst aus Board, Worktrees und Sessions. Da der Wächter nur ein Ja oder Nein kennt, schlösse das Aushängen des
 * Abschnitts sonst auch einen offenen Dialog.
 */
import { computed, onMounted, ref, shallowRef, watch, type ComputedRef, type Ref, type ShallowRef } from 'vue'
import {
  draftOf,
  draftTemplateRefusals,
  isDraftDirty,
  type AutopilotDraft,
  type TemplateRefusal
} from '../autopilot/autopilot-settings'
import type { AutopilotEntry } from '../../../shared/autopilot/unattended-start'
import { reportError } from '../errors/report-error'
import { useAutopilotStore } from '../stores/autopilot'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { useWorkflowTemplatesStore } from '../stores/workflow-templates'
import { useMessages } from './use-i18n'
import { useSaveSoon } from './use-save-soon'

interface AutopilotSection {
  /** Der Entwurf; `undefined`, bis die Konfiguration gelesen ist oder wenn sie nicht zu lesen war. */
  draft: ShallowRef<AutopilotDraft | undefined>
  /** Die Konfiguration des Workflows ist da: Erst dann lassen sich die Vorlagen prüfen (Q76). */
  checkable: ComputedRef<boolean>
  refusals: ComputedRef<Partial<Record<AutopilotEntry, TemplateRefusal>>>
  /** Das Zustandswort des Abschnitts, leer, wenn alles gespeichert ist. */
  state: ComputedRef<{ word: string; failed: boolean } | undefined>
  change(next: AutopilotDraft): void
}

const OPERATION = 'Autopilot-Einstellungen speichern'

export function useAutopilotSection(): AutopilotSection {
  const autopilot = useAutopilotStore()
  const board = useWorkflowStateStore()
  const templates = useWorkflowTemplatesStore()
  const t = useMessages()
  const draft = shallowRef<AutopilotDraft>()
  const unreadable = ref(false)
  /** Der Fehler des letzten Schreibens. */
  const failure: Ref<string | undefined> = ref()
  /** Der Fehler mit Einzelheiten, fürs Protokoll. */
  let details: string | undefined
  let writes = 0

  onMounted(async () => {
    const saved = await autopilot.loadConfig()
    if (saved) draft.value = draftOf(saved)
    else unreadable.value = true
  })

  const refusals = computed(() =>
    draft.value && board.config
      ? draftTemplateRefusals(draft.value, board.config, (entry) => ({
          offered: templates.templatesOf(entry),
          standard: templates.defaultTemplate(entry)
        }))
      : {}
  )
  const refused = computed(() => Object.keys(refusals.value).length > 0)
  const checkable = computed(() => !!board.config)

  /** Ob der Entwurf vom gespeicherten Stand abweicht: Nur dann schreibt das Verlassen. */
  const dirty = (): boolean => !!draft.value && !!autopilot.config && isDraftDirty(draft.value, autopilot.config)

  /** Ob geschrieben wird: geprüft und keine Vorlage abgelehnt; beim Verlassen nur, wenn sich etwas geändert hat. */
  const writable = (leaving: boolean): boolean => checkable.value && !refused.value && (!leaving || dirty())

  /** Schreibt den Entwurf, wenn keine Vorlage abgelehnt ist; geprüft wird erst jetzt, auch beim Verlassen. */
  async function write(leaving: boolean): Promise<void> {
    const current = draft.value
    if (!current || !writable(leaving)) return
    const mine = ++writes
    const result = await autopilot.apply(current)
    if (mine !== writes) return
    const failed = result.ok ? undefined : result.failure
    failure.value = failed?.text
    details = failed && (failed.details ?? failed.text)
  }

  /** Was nach dem letzten Schreiben ungeschrieben blieb: der Fehler, eine abgelehnte Vorlage oder keine Prüfung. */
  function unwritten(): string | undefined {
    if (details) return details
    if (!dirty()) return undefined
    if (!checkable.value) return 'unchecked'
    return refused.value ? 'refused' : undefined
  }

  const saver = useSaveSoon((leaving) => write(leaving), { operation: OPERATION, unwritten })
  // Solange der Abschnitt zu sehen ist; danach meldet `useSaveSoon`.
  watch(failure, (text) => text && reportError(OPERATION, details ?? text))

  const state = computed(() => {
    const words = t.value.settingsPage
    if (unreadable.value) return { word: words.notLoaded, failed: true }
    if (failure.value) return { word: words.saveFailed(failure.value), failed: true }
    if (draft.value && !checkable.value) return { word: words.notLoaded, failed: false }
    return refused.value && dirty() ? { word: words.notSaved, failed: false } : undefined
  })

  function change(next: AutopilotDraft): void {
    draft.value = next
    saver.soon()
  }

  return { draft, checkable, refusals, state, change }
}

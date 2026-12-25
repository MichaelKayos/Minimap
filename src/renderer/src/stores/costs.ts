/**
 * Der Stand der Kostenseiten (kosten/06, 07). Die Seite meldet sich beim
 * Erscheinen an (`open`) und beim Verlassen ab (`close`); dazwischen folgt der
 * Store `costs.changed`, höchstens etwa einmal je Sekunde (Hauptprozess). Ein
 * neuer Stand ersetzt nur die Daten: Die Seite zeichnet dieselben Knöpfe neu,
 * Fokus und Scrollstand bleiben. Zeitraum und Gruppierung bleiben über das
 * Verlassen hinaus, solange das Fenster lebt. „CSV exportieren“ schickt den
 * fertigen Text an den Speichern-Dialog des Systems.
 *
 * Team (kosten/09): `people` wählt „Nur ich“ oder „Team“ für alle Kostenseiten; `data` ist der Stoff, wie die
 * Seiten ihn zeigen (`shownData`). „Für das Team speichern“ schreibt nur auf diesen Aufruf und meldet sich ruhig;
 * `machineLabel` ist die Bezeichnung dieses Rechners darin, `renameMachine` ändert sie.
 */
import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { followValue } from '../../../shared/contract/follow-value'
import type { CostData } from '../../../shared/costs/cost-data'
import { api } from '../app/api'
import { costContext } from '../costs/cost-totals'
import type { CostExportNotice } from '../costs/csv'
import type { CostRange } from '../costs/range'
import { shownData, teamMachines, type CostPeople, type CostTeamNotice } from '../costs/team'
import { reportError } from '../errors/report-error'

/** Wie „Bezeichnung ändern“ ausging. */
type CostMachineRename = 'saved' | 'invalid' | 'io' | 'unknown'

export const useCostsStore = defineStore('costs', () => {
  /** Der Stand, wie er kam; die Seiten nehmen `data`. */
  const received = shallowRef<CostData>()
  const people = ref<CostPeople>('me')
  const data = computed(() => shownData(received.value, people.value))
  /** Es gibt Momentaufnahmen anderer Rechner: Erst dann gibt es die Wahl „Nur ich“ oder „Team“. */
  const hasTeam = computed(() => !!received.value?.team)
  const machines = computed(() => teamMachines(received.value, people.value))
  const sharing = ref(false)
  const teamNotice = ref<CostTeamNotice>()
  /** Die Bezeichnung dieses Rechners in der Momentaufnahme; bis sie da ist, keine. */
  const machineLabel = ref<string>()
  const failed = ref(false)
  const range = ref<CostRange>(30)
  const groupByEpic = ref(false)
  const exporting = ref(false)
  const exportNotice = ref<CostExportNotice>()
  let stop: (() => void) | undefined
  /** Der Stoff im gewählten Zeitraum, für die Seiten aus kosten/07; neu je Stand und Zeitraum. */
  const context = computed(() => data.value && costContext(data.value, range.value))

  /** Die Seite erscheint: anmelden, den Stand holen und ihm folgen. Zweimal ist einmal. */
  function open(): void {
    if (stop) return
    failed.value = false
    const unfollow = followValue(
      api.costs.onChanged,
      // Erst anmelden, dann fragen: Was dazwischen geschieht, kommt als Ereignis.
      () => api.costs.watch().then(() => api.costs.snapshot()),
      (next) => {
        received.value = next
        failed.value = false
      },
      {
        revision: (next) => next.revision,
        onError: (error) => {
          failed.value = true
          reportError('Kosten lesen', error)
        }
      }
    )
    stop = () => {
      unfollow()
      api.costs.unwatch()
    }
    void loadMachineLabel()
  }

  async function loadMachineLabel(): Promise<void> {
    try {
      machineLabel.value = (await api.costs.machineLabel()).label
    } catch (error) {
      reportError('Bezeichnung des Rechners lesen', error)
    }
  }

  /** „Bezeichnung ändern“: Gespeichert gilt sie für das nächste „Für das Team speichern“. */
  async function renameMachine(label: string): Promise<CostMachineRename> {
    try {
      const result = await api.costs.renameMachine({ label })
      if (result.kind === 'failed') return result.reason
      machineLabel.value = result.label
      return 'saved'
    } catch (error) {
      reportError('Bezeichnung des Rechners speichern', error)
      return 'unknown'
    }
  }

  /** Die Seite geht: abmelden. Der letzte Stand bleibt für ein schnelles Wiederkommen. */
  function close(): void {
    stop?.()
    stop = undefined
    exportNotice.value = undefined
    teamNotice.value = undefined
  }

  /** „Erneut versuchen“ nach einem Fehler beim Lesen. */
  function retry(): void {
    close()
    open()
  }

  /** Speichert den Text über den Speichern-Dialog des Systems; das Ergebnis steht ruhig auf der Seite. */
  async function exportCsv(suggestedName: string, text: string): Promise<void> {
    if (exporting.value) return
    exporting.value = true
    exportNotice.value = undefined
    try {
      const result = await api.costs.exportCsv({ suggestedName, text })
      if (result.kind === 'saved') exportNotice.value = { kind: 'saved' }
      else if (result.kind === 'failed') exportNotice.value = { kind: 'failed', reason: result.reason }
    } catch (error) {
      exportNotice.value = { kind: 'failed', reason: 'unknown' }
      reportError('Kosten als CSV speichern', error)
    } finally {
      exporting.value = false
    }
  }

  /** „Für das Team speichern“: schreibt die Momentaufnahme dieses Rechners; das Ergebnis steht ruhig auf der Seite. */
  async function saveTeam(): Promise<void> {
    if (sharing.value) return
    sharing.value = true
    teamNotice.value = undefined
    try {
      teamNotice.value = await api.costs.saveTeamSnapshot()
    } catch (error) {
      teamNotice.value = { kind: 'failed', reason: 'unknown' }
      reportError('Kosten für das Team speichern', error)
    } finally {
      sharing.value = false
    }
  }

  return {
    data,
    context,
    failed,
    range,
    groupByEpic,
    exporting,
    exportNotice,
    people,
    hasTeam,
    machines,
    sharing,
    teamNotice,
    machineLabel,
    loadMachineLabel,
    renameMachine,
    open,
    close,
    retry,
    exportCsv,
    saveTeam
  }
})

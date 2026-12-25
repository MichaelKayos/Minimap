/**
 * Die Planungsfläche der Releases (releases/07, D15, D16): die gesammelten Züge über dem gelesenen Stand, die Karte, die
 * gerade gezogen wird, und was der Backlog daneben zeigt. Nichts davon ist geschrieben; das tut `releases.save` nach dem
 * Diff. Die Züge überstehen einen Wechsel der Ansicht, nicht den der Umgebung.
 */
import { defineStore } from 'pinia'
import { computed, reactive, ref, shallowRef, watch } from 'vue'
import { isFolderRead, type ReleaseFile } from '../../../shared/releases/change'
import type { ScopeEntry } from '../../../shared/releases/model'
import {
  heldFiles,
  mayTake,
  plannedFiles,
  planTargets,
  releaseChanges,
  settledMoves,
  touches as movesTouch,
  withMove,
  type PlanMove
} from '../../../shared/releases/planning'
import { openVersions, scopeKey, ticketEntry, type ReleaseBoard } from '../../../shared/releases/scope'
import { releaseLists } from '../workflow/releases-view'
import { useEnvironmentStore } from './environment'
import { useReleasesStore } from './releases'
import { useWorkflowStateStore } from './workflow-state'

/** Eine Karte, die gezogen wird. */
interface DraggedEntry {
  readonly entry: ScopeEntry
  readonly title: string
  /** Das Release, aus dem sie kommt; `null`: aus dem Backlog. */
  readonly from: string | null
}

/** Ein eben angelegtes Ticket, das das Board noch nicht gelesen hat, und das Release, in das es soll. */
interface CreatedTicket {
  readonly path: string
  readonly fileName: string
}

const NO_FILES: readonly ReleaseFile[] = []

export const useReleasePlanningStore = defineStore('release-planning', () => {
  const environment = useEnvironmentStore()
  const releases = useReleasesStore()
  const state = useWorkflowStateStore()

  const moves = shallowRef<readonly PlanMove[]>([])
  const created = shallowRef<readonly CreatedTicket[]>([])
  const dragged = shallowRef<DraggedEntry>()
  /** Suche, Filter und aufgeklappte Zeilen des Backlogs. */
  const query = ref('')
  const unplannedOnly = ref(false)
  const expanded = reactive(new Set<string>())

  /** Erst mit Stand und Konfiguration: Vorher gäbe es keine Karte, und jeder Zug fiele weg. */
  const board = computed<ReleaseBoard | undefined>(() =>
    state.snapshot && state.config
      ? { features: state.features, tickets: state.tickets, epics: state.config.epics }
      : undefined
  )
  const read = computed(() => releases.folder?.files ?? NO_FILES)
  const files = computed(() => plannedFiles(read.value, moves.value))
  /** Die Listen wie im Store `releases`, mit dem geplanten Umfang. */
  const lists = computed(() => releaseLists(files.value))
  /** Was „Speichern …“ schreibt; dieselbe Liste, solange sich weder Züge noch Dateien ändern. */
  const changes = computed(() => releaseChanges(read.value, moves.value))
  /** Die Dateien der Züge, die sich gerade nicht schreiben lassen; solange es eine gibt, ist „Speichern …“ gesperrt. */
  const held = computed(() => heldFiles(read.value, moves.value))
  /** Wie viele Änderungen warten, auch angelegte Tickets, die das Board noch nicht gelesen hat, und an wie vielen Dateien. */
  const count = computed(() => moves.value.length + created.value.length)
  const fileCount = computed(() => {
    const names = [...moves.value.flatMap(({ from, to }) => [from, to]), ...created.value.map((one) => one.fileName)]
    return new Set(names.filter((one) => one !== null)).size
  })
  /** Ob eine wartende Änderung dieses Release berührt: Dann lässt es sich nicht schließen, sie ginge sonst verloren. */
  const touches = (fileName: string): boolean =>
    movesTouch(moves.value, fileName) || created.value.some((one) => one.fileName === fileName)
  /** In welchen offenen Releases ein Eintrag nach den Zügen steht. */
  const versionsOf = computed(() =>
    openVersions(
      lists.value.open.map(({ release }) => release),
      { features: state.features }
    )
  )

  /** Die Releases, die den Eintrag aufnehmen, nach SemVer. */
  function targetsOf(entry: ScopeEntry): { fileName: string; version: string }[] {
    if (!board.value) return []
    const names = new Set(planTargets(files.value, entry, board.value).map(({ fileName }) => fileName))
    return lists.value.open
      .filter(({ fileName }) => names.has(fileName))
      .map(({ fileName, release }) => ({ fileName, version: release.version }))
  }

  const dropTargets = computed(
    () => new Set(dragged.value ? targetsOf(dragged.value.entry).map(({ fileName }) => fileName) : [])
  )

  /** Ob das Release die gezogene Karte nimmt. */
  const accepts = (fileName: string): boolean => dropTargets.value.has(fileName)

  /** Sammelt einen Zug; ein Release, das die Karte nicht nimmt, ändert nichts. */
  function move(step: PlanMove): void {
    if (step.to !== null && !targetsOf(step.entry).some(({ fileName }) => fileName === step.to)) return
    moves.value = withMove(moves.value, step)
  }

  /** Plant ein gelesenes Ticket ein, außer sein Feature oder Epic steht schon im Umfang (D5). `false`: noch nicht gelesen. */
  function planRead({ path, fileName }: CreatedTicket): boolean {
    const ticket = board.value?.tickets.find((one) => one.path === path)
    const release = lists.value.open.find((one) => one.fileName === fileName)?.release
    if (!ticket || !release) return false
    const entry = ticketEntry(ticket)
    if (!versionsOf.value(entry).includes(release.version)) move({ entry, from: null, to: fileName })
    return true
  }

  function planArrived(): void {
    if (created.value.length) created.value = created.value.filter((one) => !planRead(one))
  }

  /** „Neues Ticket …“ auf einer Bahn (D17): Der Zug entsteht, sobald das Board das Ticket gelesen hat; vorher gäbe es kein Ziel. */
  function planCreated(path: string, fileName: string): void {
    created.value = [...created.value, { path, fileName }]
    planArrived()
  }

  /** Ob der Eintrag im geplanten Umfang dieses Releases noch nicht gespeichert ist. */
  const isUnsaved = (fileName: string, entry: ScopeEntry): boolean =>
    moves.value.some(({ entry: moved, to }) => to === fileName && scopeKey(moved) === scopeKey(entry))

  /** „Verwerfen“: zurück zum gelesenen Stand. */
  function discard(): void {
    moves.value = []
    created.value = []
  }

  function toggle(key: string): void {
    if (!expanded.delete(key)) expanded.add(key)
  }

  // Ein neuer Stand der Dateien oder des Boards: Nach dem Speichern enthält er die Züge schon, und sie fallen weg (D8).
  watch([() => releases.folder, board], ([folder, shown]) => {
    if (!folder || !isFolderRead(folder)) return
    // Ein Release, das inzwischen geschlossen oder weg ist, nimmt kein wartendes Ticket mehr.
    const open = new Set(folder.files.filter(mayTake).map(({ fileName }) => fileName))
    if (created.value.length) created.value = created.value.filter(({ fileName }) => open.has(fileName))
    if (shown && moves.value.length) moves.value = settledMoves(moves.value, folder.files, shown)
  })

  watch([board, lists], planArrived)

  watch(
    () => environment.environment?.path,
    () => {
      discard()
      dragged.value = undefined
      query.value = ''
      unplannedOnly.value = false
      expanded.clear()
    }
  )

  return {
    moves,
    dragged,
    query,
    unplannedOnly,
    expanded,
    lists,
    changes,
    held,
    count,
    fileCount,
    touches,
    versionsOf,
    targetsOf,
    accepts,
    move,
    planCreated,
    isUnsaved,
    discard,
    toggle
  }
})

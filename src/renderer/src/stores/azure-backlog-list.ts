/**
 * Die Liste der Work Items aus den Dateien (azure-devops/05) und wie sie zuletzt dastand: Filter, zugeklappte Zeilen
 * und die Zeile, zu der „Zurück“ aus einer Datei führt. Das bleibt, solange die Verbindung dieselbe ist. Das gewählte
 * Team (azure-devops/14) bestimmt, was überhaupt zur Liste gehört; die Filter gelten darin.
 */
import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import type { BacklogItem } from '../../../shared/azure-devops/backlog'
import { connectionKey, type AzureConnection } from '../../../shared/azure-devops/connection'
import type { TeamsState } from '../../../shared/azure-devops/teams'
import { api } from '../app/api'
import { backlogRows, backlogTree, isFiltering, parentIds, type BacklogFilter } from '../azure-devops/backlog-tree'
import { inTeam } from '../azure-devops/team-scope'
import { followOnce } from '../composables/use-followers'
import { reportError } from '../errors/report-error'

/** Ab so vielen Work Items beginnt die Liste zugeklappt. */
const LARGE = 200
const noFilter = (): BacklogFilter => ({ query: '', type: '', state: '' })

export const useAzureBacklogListStore = defineStore('azure-backlog-list', () => {
  /** Fehlt, bis die Dateien einmal gelesen sind. */
  const items = shallowRef<readonly BacklogItem[]>()
  const teams = shallowRef<TeamsState>({ teams: [] })
  const filter = ref(noFilter())
  /** Fehlt, solange niemand etwas auf- oder zugeklappt hat. */
  const chosen = shallowRef<ReadonlySet<number>>()
  const current = ref<string>()
  const returnTo = ref<string>()
  let shownFor = ''
  let turn = 0
  let reading = false

  /** Das gewählte Team, wenn es das noch gibt und sein Backlog bekannt ist; sonst gelten alle. */
  const team = computed(() => teams.value.teams.find(({ id, scope }) => scope && id === teams.value.chosen))
  const tree = computed(() => backlogTree(items.value ?? [], team.value?.scope && inTeam(team.value.scope)))
  const closed = computed(
    () => chosen.value ?? (tree.value.items.length > LARGE ? parentIds(tree.value) : new Set<number>())
  )
  const filtering = computed(() => isFiltering(filter.value))
  const rows = computed(() => backlogRows(tree.value, filter.value, closed.value))

  async function refresh(): Promise<void> {
    const mine = ++turn
    reading = true
    try {
      const [next, known] = await Promise.all([api.azureDevOps.items(), api.azureDevOps.teams()])
      if (mine !== turn) return
      items.value = next
      teams.value = known
    } catch (error) {
      reportError('Work Items aus den Dateien lesen', error)
    } finally {
      if (mine === turn) reading = false
    }
  }

  /** Ohne `id` alle Teams. Die Liste wechselt sofort; der Hauptprozess merkt sich nur die Wahl. */
  async function chooseTeam(id: string | undefined): Promise<void> {
    // Eine Antwort, die noch unterwegs ist, kennt die Wahl nicht: Sie zählt nicht, und danach liest die Liste neu.
    const again = reading
    turn++
    reading = false
    const { chosen: _, ...rest } = teams.value
    teams.value = { ...rest, ...(id !== undefined && { chosen: id }) }
    try {
      await api.azureDevOps.chooseTeam(id === undefined ? {} : { team: id })
    } catch (error) {
      reportError('Team für das Backlog merken', error)
    }
    if (again) await refresh()
  }

  /** Beginnt leer, sobald die Seite eine andere Verbindung zeigt; was davor gelesen wurde, kann noch zur alten gehören. */
  function show(connection: AzureConnection | undefined): void {
    const next = connection ? connectionKey(connection) : ''
    if (next === shownFor) return
    shownFor = next
    turn++
    items.value = undefined
    teams.value = { teams: [] }
    chosen.value = undefined
    current.value = undefined
    returnTo.value = undefined
    resetFilter()
  }

  /**
   * Solange die Seite steht, meldet `changed` jeden Abruf, der zu Ende ist, und jede Änderung der Dateien. Mit ihnen kann
   * sich auch die Verbindung ändern, etwa durch einen Pull; darum entscheidet die Seite, was sie neu liest.
   */
  function follow(changed: () => void): void {
    filesChanged = changed
    followFiles()
  }
  let filesChanged = (): void => undefined
  const followFiles = followOnce(() => {
    const stop = api.azureDevOps.onBacklogChanged((next) => {
      if (!next.running) filesChanged()
    })
    api.azureDevOps.watch()
    return [stop, () => api.azureDevOps.unwatch()]
  })

  function resetFilter(): void {
    filter.value = noFilter()
  }

  function setOpen(ids: readonly number[], open: boolean): void {
    const next = new Set(closed.value)
    for (const id of ids) {
      if (open) next.delete(id)
      else next.add(id)
    }
    chosen.value = next
  }

  function toggleAll(): void {
    chosen.value = closed.value.size ? new Set() : parentIds(tree.value)
  }

  return {
    ...{ items, teams, team, tree, filter, filtering, closed, rows, current, returnTo },
    ...{ refresh, chooseTeam, show, follow, resetFilter, setOpen, toggleAll }
  }
})

<script setup lang="ts">
/**
 * Die Work Items als Baum mit Filtern (azure-devops/05): ein Tabstopp, Bewegen, Klappen und Öffnen mit den Tasten aus
 * `tree-keys.ts`; Menü und Buchstabensuche gibt es hier nicht. Eine Zeile öffnet ihre Datei; zurück auf der Seite steht der Fokus wieder auf ihr.
 */
import { computed, nextTick, onMounted, useTemplateRef, watch } from 'vue'
import { BACKLOG_PATH } from '../../../../shared/azure-devops/connection'
import type { BacklogItem } from '../../../../shared/azure-devops/backlog'
import type { BacklogRow } from '../../azure-devops/backlog-tree'
import { useAzureMessages } from '../../composables/use-azure-messages'
import { useNewTabClick } from '../../composables/use-new-tab-click'
import { useOpenFile } from '../../composables/use-open-file'
import { treeKey } from '../../util/tree-keys'
import { useAzureBacklogListStore } from '../../stores/azure-backlog-list'
import { useViewTabsStore } from '../../stores/view-tabs'
import AzureBacklogRow from './AzureBacklogRow.vue'
import AzureTeams from './AzureTeams.vue'

const t = useAzureMessages()
const list = useAzureBacklogListStore()
const viewTabs = useViewTabsStore()
const openFile = useOpenFile()
const newTabClick = useNewTabClick()
const tree = useTemplateRef('tree')
const search = useTemplateRef('search')

/** Was vorkommt, dazu der gewählte Wert, auch wenn ihn inzwischen kein Work Item mehr hat. */
function options(key: 'type' | 'state'): string[] {
  const values = list.tree.items.map((item: BacklogItem) => item[key])
  return [...new Set([...values, list.filter[key]])].filter((value) => !!value).sort() as string[]
}
const types = computed(() => options('type'))
const states = computed(() => options('state'))

/** Warum der Umschalter fehlt oder nicht stimmt. */
const teamsNotice = computed(() => {
  const { teamsUnread, teamGone, teamReasons, reasons } = t.value.azureDevOps
  const { teams, reason, chosen } = list.teams
  if (reason) return `${teamsUnread} · ${{ ...reasons, ...teamReasons }[reason]}`
  if (chosen === undefined || list.team) return undefined
  const unread = teams.find(({ id }) => id === chosen)
  return unread ? `${unread.name} · ${t.value.azureDevOps.teamUnread}` : teamGone
})

const tabStop = computed(() =>
  list.rows.some(({ node }) => node.key === list.current) ? list.current : list.rows[0]?.node.key
)
const rowElement = (key: string | undefined): HTMLElement | null | undefined =>
  key === undefined ? undefined : tree.value?.querySelector<HTMLElement>(`[data-key="${key}"]`)

function focus(key: string | undefined): void {
  list.current = key
  rowElement(key)?.focus()
}

function open(row: BacklogRow, newTab: boolean): void {
  const path = `${BACKLOG_PATH}${row.node.key}.md`
  list.current = row.node.key
  if (newTab) {
    void viewTabs.openInNewTab({ content: { kind: 'file', path } })
    return
  }
  list.returnTo = row.node.key
  void openFile(path)
}

const rowOf = ({ target }: Event): BacklogRow | undefined => {
  const key = target instanceof Element ? target.closest<HTMLElement>('[data-key]')?.dataset['key'] : undefined
  return list.rows.find(({ node }) => node.key === key)
}

function clicked(event: MouseEvent): void {
  const row = rowOf(event)
  if (!row) return
  const onToggle = event.target instanceof Element && !!event.target.closest('.toggle')
  if (!onToggle || !row.count) open(row, newTabClick(event))
  else if (!list.filtering) list.setOpen([row.item.id], !row.expanded)
}

function auxclicked(event: MouseEvent): void {
  const row = event.button === 1 ? rowOf(event) : undefined
  if (!row) return
  event.preventDefault()
  open(row, true)
}

function pressed(event: KeyboardEvent): void {
  const action = treeKey(event, list.rows, rowOf(event)?.node.key, { typing: false })
  if (!action || action.kind === 'type' || action.kind === 'menu') return
  event.preventDefault()
  if (action.kind === 'focus') focus(action.key)
  else if (action.kind === 'activate') open(action.row, false)
  else if (action.kind === 'search') search.value?.focus()
  else if (action.kind === 'open') setOpen(action.rows, action.open)
}

function setOpen(rows: readonly BacklogRow[], open: boolean): void {
  // Mit Filter bleibt alles offen; „Links“ führt dann gleich zum Elternteil.
  if (list.filtering) {
    const parent = rows[0]?.parentKey
    if (!open && parent !== undefined) focus(parent)
    return
  }
  list.setOpen(
    rows.map(({ item }) => item.id),
    open
  )
}

// Verschwindet die Zeile mit dem Fokus, etwa nach einem Abruf, geht er an die Zeile mit dem Tabstopp.
watch(
  () => list.rows,
  async () => {
    if (!tree.value?.contains(document.activeElement)) return
    await nextTick()
    if (document.activeElement !== document.body) return
    if (list.rows.length) focus(tabStop.value)
    else search.value?.focus()
  }
)

onMounted(() => {
  if (list.returnTo !== undefined && rowElement(list.returnTo)) focus(list.returnTo)
  list.returnTo = undefined
})
</script>

<template>
  <div>
    <div class="filters">
      <input
        ref="search"
        v-model="list.filter.query"
        type="search"
        :placeholder="t.azureDevOps.search"
        :aria-label="t.azureDevOps.search"
      />
      <AzureTeams />
      <select v-model="list.filter.type" :aria-label="t.azureDevOps.type">
        <option value="">{{ t.azureDevOps.type }} · {{ t.azureDevOps.all }}</option>
        <option v-for="name in types" :key="name" :value="name">{{ name }}</option>
      </select>
      <select v-model="list.filter.state" :aria-label="t.azureDevOps.status">
        <option value="">{{ t.azureDevOps.status }} · {{ t.azureDevOps.all }}</option>
        <option v-for="name in states" :key="name" :value="name">{{ name }}</option>
      </select>
      <button type="button" class="button quiet" :disabled="list.filtering" @click="list.toggleAll()">
        {{ list.closed.size ? t.azureDevOps.expandAll : t.azureDevOps.collapseAll }}
      </button>
    </div>
    <p v-if="teamsNotice" class="notice" role="status">{{ teamsNotice }}</p>
    <p v-if="!list.rows.length && !list.filtering" role="status">{{ t.azureDevOps.none }}</p>
    <div v-else-if="!list.rows.length" class="filters">
      <p role="status">{{ t.azureDevOps.noHits }}</p>
      <button type="button" class="button" @click="list.resetFilter()">{{ t.azureDevOps.resetFilter }}</button>
    </div>
    <ul
      v-else
      ref="tree"
      role="tree"
      :aria-label="t.azureDevOps.workItems"
      @click="clicked"
      @auxclick="auxclicked"
      @keydown="pressed"
      @focusin="list.current = rowOf($event)?.node.key"
    >
      <AzureBacklogRow v-for="row in list.rows" :key="row.node.key" :row="row" :tab-stop="row.node.key === tabStop" />
    </ul>
  </div>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.filters input {
  flex: 1;
  min-width: 145px;
}
.filters select {
  max-width: min(100%, 200px);
}
.notice {
  margin: 0 0 12px;
  color: var(--muted);
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>

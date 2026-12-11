<script setup lang="ts">
import { computed, nextTick, useTemplateRef } from 'vue'
import { useItemDetail } from '../../composables/use-item-detail'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarDragSource } from '../../composables/use-sidebar-drag-source'
import { useDialogsStore } from '../../stores/dialogs'
import { useShellsStore, type ShellEntry } from '../../stores/shells'
import { shellStateWord } from '../../terminal/shell-facts'
import AppIcon from '../ui/AppIcon.vue'
import ShellRowMenu from '../terminal/ShellRowMenu.vue'

const props = defineProps<{ terminals: ShellEntry[] }>()
const emit = defineEmits<{ focusLayout: [] }>()
const t = useMessages()
const words = computed(() => t.value.environment.view.sessionsLayout)
const shells = useShellsStore()
const dialogs = useDialogsStore()
const { focus } = useItemDetail()
const table = useTemplateRef('table')
const menu = useTemplateRef('menu')
const sidebarDrag = useSidebarDragSource()
const hasEndedShell = computed(() => props.terminals.some(({ state }) => state === 'ended'))
const rows = computed(() =>
  props.terminals.map((shell) => ({
    shell,
    title: shells.titleOf(shell.id),
    folder: shells.folderOf(shell.id),
    status: shellStateWord(shell, t.value.environment.shell),
    inWorkspace: shells.inArrangement.has(shell.id)
  }))
)

async function openShell(id: string): Promise<void> {
  if (await shells.show(id)) await focus()
}

async function restoreRowFocus(index: number): Promise<void> {
  await nextTick()
  if (document.activeElement !== document.body) return
  const targets = table.value?.querySelectorAll<HTMLButtonElement>('.row-title')
  if (targets?.length) targets[Math.min(index, targets.length - 1)]?.focus()
  else emit('focusLayout')
}

async function closeShell(id: string, index: number): Promise<void> {
  await shells.close(id)
  if (!shells.byId(id)) await restoreRowFocus(index)
}

function reopenShell(id: string, index: number): void {
  shells.reopen(id)
  void restoreRowFocus(index)
}

function showMenu(event: MouseEvent, id: string): void {
  const row = event.currentTarget
  const opener = row instanceof HTMLElement ? row.querySelector<HTMLButtonElement>('.row-title') : null
  menu.value?.openAt(event, id, opener)
}
</script>

<template>
  <div class="table-wrap">
    <table
      ref="table"
      class="overview-table terminal-table has-terminals"
      :class="{ 'has-ended-terminal': hasEndedShell }"
    >
      <caption>
        {{ t.sidebar.shells.group }}
      </caption>
      <thead>
        <tr>
          <th scope="col">{{ words.name }}</th>
          <th scope="col" class="state">{{ words.status }}</th>
          <th scope="col" class="context">{{ words.context }}</th>
          <th scope="col" class="actions"><span class="visually-hidden">{{ words.actions }}</span></th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="({ shell, title, folder, status, inWorkspace }, index) in rows"
          :key="shell.id"
          @contextmenu.prevent="showMenu($event, shell.id)"
        >
          <th scope="row" :aria-labelledby="`overview-terminal-${index}`">
            <button
              :id="`overview-terminal-${index}`"
              type="button"
              class="row-title truncate"
              :title="title"
              v-bind="sidebarDrag.bind({ shellId: shell.id })"
              @click="openShell(shell.id)"
            >
              {{ title }}
            </button>
            <div class="row-meta">
              <span v-if="folder" class="truncate" :title="shell.folder">{{ folder }}</span>
              <span v-if="inWorkspace">{{ t.environment.view.inLayout }}</span>
            </div>
          </th>
          <td class="state">{{ status }}</td>
          <td class="context"><span class="secondary truncate">{{ shell.shell || '—' }}</span></td>
          <td class="actions">
            <div class="row-actions">
              <button
                v-if="shell.state === 'ended'"
                type="button"
                class="icon-button"
                :aria-label="words.terminalAction(t.environment.shellClose.reopen, title)"
                :title="t.environment.shellClose.reopen"
                @click="reopenShell(shell.id, index)"
              >
                <AppIcon name="history" />
              </button>
              <button
                type="button"
                class="icon-button"
                :aria-label="words.terminalAction(t.environment.shell.rename, title)"
                :title="t.environment.shell.rename"
                @click="dialogs.show({ kind: 'rename-shell', shellId: shell.id })"
              >
                <AppIcon name="rename" />
              </button>
              <button
                type="button"
                class="icon-button"
                :aria-label="words.terminalAction(t.environment.shellClose.close, title)"
                :title="t.environment.shellClose.close"
                :disabled="shells.isLocked(shell.id)"
                @click="closeShell(shell.id, index)"
              >
                <AppIcon name="close" />
              </button>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
    <ShellRowMenu ref="menu" />
  </div>
</template>

<style scoped src="./overview-table.css"></style>

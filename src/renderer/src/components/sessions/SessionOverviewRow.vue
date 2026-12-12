<script setup lang="ts">
/** Eine Zeile in „Alle Sessions“: Titel, Status mit Wort, Kontext, letzte Aktivität und das Menü ⋯. */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useNow } from '../../composables/use-now'
import type { SessionOverviewRow } from '../../sessions/overview-rows'
import { useSessionMenuStore } from '../../stores/session-menu'
import { formatTime, formatWhen } from '../../util/format'
import AppIcon from '../ui/AppIcon.vue'
import SessionOverviewTitle from './SessionOverviewTitle.vue'

const props = defineProps<{ row: SessionOverviewRow; index: number }>()
const emit = defineEmits<{ open: [] }>()
const t = useMessages()
const words = computed(() => t.value.environment.view.sessionsLayout)
const menus = useSessionMenuStore()
const now = useNow()

/** Das Menü gibt es nur für eine Session, die steht. */
function showMenu(): void {
  if (props.row.menu) menus.showMenu(props.row.menu)
}
</script>

<template>
  <tr :class="row.statusClass" @contextmenu.prevent="showMenu">
    <SessionOverviewTitle :row="row" :index="index" @open="emit('open')" />
    <td class="state">
      <span class="status-word" :class="{ failed: row.failed }" :title="row.statusTitle">
        <span v-if="row.dot" class="status-dot" aria-hidden="true"></span>
        {{ row.status }}
      </span>
    </td>
    <td class="context">
      <span v-if="row.worktree" class="context-value truncate" :title="row.worktree">{{ row.worktree }}</span>
      <span v-if="row.model" class="secondary context-value truncate" :title="row.session.model">{{ row.model }}</span>
      <span v-if="!row.context" class="secondary">—</span>
    </td>
    <td class="activity">
      <time
        v-if="row.activity !== undefined"
        :datetime="new Date(row.activity).toISOString()"
        :title="formatTime(row.activity)"
      >
        {{ formatWhen(row.activity, now) }}
      </time>
      <span v-else>—</span>
    </td>
    <td class="actions">
      <button
        v-if="row.menu"
        type="button"
        class="icon-button"
        :aria-label="words.sessionActions(row.title)"
        :title="words.sessionActions(row.title)"
        aria-haspopup="menu"
        @click="showMenu"
      >
        <AppIcon name="more" />
      </button>
    </td>
  </tr>
</template>

<style scoped src="./overview-table.css"></style>

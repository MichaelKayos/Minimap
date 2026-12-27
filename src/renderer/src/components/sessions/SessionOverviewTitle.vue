<script setup lang="ts">
/** Die erste Zelle einer Zeile in „Alle Sessions“: Titel zum Öffnen, letzte Nachricht, Ticket und, schmal, Kontext und Zeit. */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useNow } from '../../composables/use-now'
import { useSidebarDragSource } from '../../composables/use-sidebar-drag-source'
import type { SessionOverviewRow } from '../../sessions/overview-rows'
import { formatTime, formatWhen } from '../../util/format'
import TicketLink from '../workflow/TicketLink.vue'
import SubagentList from './SubagentList.vue'
import { providerLabel } from '../../sessions/session-identity'

const props = defineProps<{ row: SessionOverviewRow; index: number }>()
const emit = defineEmits<{ open: [] }>()
const t = useMessages()
const now = useNow()
const sidebarDrag = useSidebarDragSource()

const titleId = computed(() => `overview-session-${props.index}`)
/** Ziehen in die rechte Seitenleiste nur mit einer Session, die steht. */
const drag = computed(() => sidebarDrag.bind(props.row.menu && { sessionId: props.row.menu.id }))
</script>

<template>
  <th scope="row" :aria-labelledby="titleId">
    <button
      v-if="row.openable"
      :id="titleId"
      type="button"
      class="row-title truncate"
      :title="row.title"
      v-bind="drag"
      @click="emit('open')"
    >
      {{ row.title }}
    </button>
    <span v-else :id="titleId" class="row-title truncate" :title="t.sidebar.cannotOpen">{{ row.title }}</span>
    <div class="row-meta">
      <span>{{ providerLabel(row.session, t.providerSettings) }}</span>
      <span v-if="row.session.lastMessage" class="message truncate" :title="row.session.lastMessage">{{
        row.session.lastMessage
      }}</span>
      <span v-if="row.inWorkspace">{{ t.environment.view.inLayout }}</span>
      <SubagentList :subagents="row.session.subagents" compact />
      <TicketLink v-if="row.menu" :session-id="row.menu.id" :status="row.menu.status" />
    </div>
    <div class="compact-facts secondary">
      <span v-if="row.context" class="narrow-context truncate">
        {{ row.context }}
      </span>
      <time
        v-if="row.activity !== undefined"
        class="narrow-activity"
        :datetime="new Date(row.activity).toISOString()"
        :title="formatTime(row.activity)"
      >
        {{ formatWhen(row.activity, now) }}
      </time>
    </div>
  </th>
</template>

<style scoped src="./overview-table.css"></style>

<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useNow } from '../../composables/use-now'
import { useSidebarDragSource } from '../../composables/use-sidebar-drag-source'
import { shortModel } from '../../sessions/model-name'
import { hasId, isSettled, type RasterTile } from '../../sessions/raster-tiles'
import { canOpen, hasFailed, isStarting, startStatusText, startTitle } from '../../sessions/session-facts'
import { sessionStatusTitle, statusClass } from '../../sessions/status'
import { tileWorktree } from '../../sessions/worktree-facts'
import { useSessionMenuStore } from '../../stores/session-menu'
import { useTerminalsStore } from '../../stores/terminals'
import { useViewStore } from '../../stores/view'
import { formatTime, formatWhen } from '../../util/format'
import AppIcon from '../ui/AppIcon.vue'
import TicketLink from '../workflow/TicketLink.vue'
import SubagentList from './SubagentList.vue'

const props = defineProps<{ tiles: RasterTile[] }>()
const emit = defineEmits<{ open: [tile: RasterTile] }>()
const t = useMessages()
const words = computed(() => t.value.environment.view.sessionsLayout)
const terminalStore = useTerminalsStore()
const view = useViewStore()
const menus = useSessionMenuStore()
const now = useNow()
const sidebarDrag = useSidebarDragSource()

const rows = computed(() =>
  props.tiles.map((tile) => {
    const { session, provisional } = tile
    const build = session.id ? terminalStore.builds.get(session.id) : terminalStore.newSession?.build
    const starting = isStarting(build)
    const failed = hasFailed(build, !session.id && !!terminalStore.newSession?.failure)
    return {
      tile,
      session,
      title: startTitle(session, build, provisional),
      status: failed
        ? t.value.environment.common.startFailed
        : startStatusText(session.status, build, { starting, failed }) || words.value.unknown,
      statusTitle: starting || failed ? undefined : sessionStatusTitle(session),
      statusClass: starting || failed ? undefined : statusClass(session.status),
      failed,
      openable: provisional || canOpen(session) || (hasId(session) && terminalStore.openIds.includes(session.id)),
      menu: isSettled(session, provisional) ? session : undefined,
      inWorkspace: !!session.id && view.sessionsInArrangement.has(session.id),
      worktree: tileWorktree(session),
      model: shortModel(session.model),
      activity: provisional ? undefined : session.lastActivity
    }
  })
)
</script>

<template>
  <div class="table-wrap">
    <table class="overview-table sessions-table">
      <caption class="visually-hidden">
        {{ words.allSessions }}
      </caption>
      <thead>
        <tr>
          <th scope="col">{{ words.name }}</th>
          <th scope="col" class="state">{{ words.status }}</th>
          <th scope="col" class="context">{{ words.context }}</th>
          <th scope="col" class="activity">{{ words.activity }}</th>
          <th scope="col" class="actions"><span class="visually-hidden">{{ words.actions }}</span></th>
        </tr>
      </thead>
      <tbody v-if="rows.length">
        <tr
          v-for="(row, index) in rows"
          :key="row.tile.key"
          :class="row.statusClass"
          @contextmenu.prevent="row.menu && menus.showMenu(row.menu)"
        >
          <th scope="row" :aria-labelledby="`overview-session-${index}`">
            <button
              v-if="row.openable"
              :id="`overview-session-${index}`"
              type="button"
              class="row-title truncate"
              :title="row.title"
              v-bind="sidebarDrag.bind(row.menu && { sessionId: row.menu.id })"
              @click="emit('open', row.tile)"
            >
              {{ row.title }}
            </button>
            <span v-else :id="`overview-session-${index}`" class="row-title truncate" :title="t.sidebar.cannotOpen">{{
              row.title
            }}</span>
            <div class="row-meta">
              <span v-if="row.session.lastMessage" class="message truncate" :title="row.session.lastMessage">{{
                row.session.lastMessage
              }}</span>
              <span v-if="row.inWorkspace">{{ t.environment.view.inLayout }}</span>
              <SubagentList :subagents="row.session.subagents" compact />
              <TicketLink v-if="row.menu" :session-id="row.menu.id" />
            </div>
            <div class="compact-facts secondary">
              <span v-if="row.worktree || row.model" class="narrow-context truncate">
                {{ [row.worktree, row.model].filter(Boolean).join(' · ') }}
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
          <td class="state">
            <span class="status-word" :class="{ failed: row.failed }" :title="row.statusTitle">
              <span v-if="row.statusClass || row.failed" class="status-dot" aria-hidden="true"></span>
              {{ row.status }}
            </span>
          </td>
          <td class="context">
            <span v-if="row.worktree" class="context-value truncate" :title="row.worktree">{{ row.worktree }}</span>
            <span v-if="row.model" class="secondary context-value truncate" :title="row.session.model">{{
              row.model
            }}</span>
            <span v-if="!row.worktree && !row.model" class="secondary">—</span>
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
              @click="menus.showMenu(row.menu)"
            >
              <AppIcon name="more" />
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped src="./overview-table.css"></style>

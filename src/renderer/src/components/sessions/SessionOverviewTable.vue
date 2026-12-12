<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { shortModel } from '../../sessions/model-name'
import { hasId, isSettled, type RasterTile } from '../../sessions/raster-tiles'
import { canOpen, hasFailed, isStarting, startStatusText, startTitle } from '../../sessions/session-facts'
import { sessionStatusTitle, statusClass } from '../../sessions/status'
import { tileWorktree } from '../../sessions/worktree-facts'
import { contextLine, type SessionOverviewRow as OverviewRow } from '../../sessions/overview-rows'
import { useTerminalsStore } from '../../stores/terminals'
import { useViewStore } from '../../stores/view'
import OverviewTableHead from './OverviewTableHead.vue'
import SessionOverviewRow from './SessionOverviewRow.vue'

const props = defineProps<{ tiles: RasterTile[] }>()
const emit = defineEmits<{ open: [tile: RasterTile] }>()
const t = useMessages()
const words = computed(() => t.value.environment.view.sessionsLayout)
const terminalStore = useTerminalsStore()
const view = useViewStore()

const rows = computed(() =>
  props.tiles.map((tile): OverviewRow => {
    const { session, provisional } = tile
    const build = session.id ? terminalStore.builds.get(session.id) : terminalStore.newSession?.build
    const starting = isStarting(build)
    const failed = hasFailed(build, !session.id && !!terminalStore.newSession?.failure)
    const shownClass = starting || failed ? undefined : statusClass(session.status)
    const worktree = tileWorktree(session)
    const model = shortModel(session.model)
    return {
      tile,
      session,
      title: startTitle(session, build, provisional),
      status: failed
        ? t.value.environment.common.startFailed
        : startStatusText(session.status, build, { starting, failed }) || words.value.unknown,
      statusTitle: starting || failed ? undefined : sessionStatusTitle(session),
      statusClass: shownClass,
      failed,
      dot: !!shownClass || failed,
      openable: provisional || canOpen(session) || (hasId(session) && terminalStore.openIds.includes(session.id)),
      menu: isSettled(session, provisional) ? session : undefined,
      inWorkspace: !!session.id && view.sessionsInArrangement.has(session.id),
      worktree,
      model,
      context: contextLine(worktree, model),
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
      <OverviewTableHead activity />
      <tbody v-if="rows.length">
        <SessionOverviewRow
          v-for="(row, index) in rows"
          :key="row.tile.key"
          :row="row"
          :index="index"
          @open="emit('open', row.tile)"
        />
      </tbody>
    </table>
  </div>
</template>

<style scoped src="./overview-table.css"></style>

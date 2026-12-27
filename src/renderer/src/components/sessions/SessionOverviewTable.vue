<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { Build } from '../../sessions/start-steps'
import { shortModel } from '../../sessions/model-name'
import { isSettled, type RasterTile, type TileSession } from '../../sessions/raster-tiles'
import { hasFailed, isStarting, openable, startStatusText, startTitle } from '../../sessions/session-facts'
import { endingStatus, sessionStatusTitle, statusClass } from '../../sessions/status'
import { tileWorktree } from '../../sessions/worktree-facts'
import { contextLine, type SessionOverviewRow as OverviewRow } from '../../sessions/overview-rows'
import { useNoticesStore } from '../../stores/notices'
import { useTerminalsStore } from '../../stores/terminals'
import { useViewPanesStore } from '../../stores/view-panes'
import OverviewTableHead from './OverviewTableHead.vue'
import SessionOverviewRow from './SessionOverviewRow.vue'

const props = defineProps<{ tiles: RasterTile[] }>()
const emit = defineEmits<{ open: [tile: RasterTile] }>()
const t = useMessages()
const words = computed(() => t.value.environment.view.sessionsLayout)
const terminalStore = useTerminalsStore()
const viewPanes = useViewPanesStore()
const notices = useNoticesStore()

type RowStatus = Pick<OverviewRow, 'status' | 'statusTitle' | 'statusClass' | 'busy' | 'failed' | 'dot'>

/** Statuswort, Tooltip und Punkt der Zeile; solange sie beendet wird, „wird beendet …“ mit Kreis. */
function statusOf(session: TileSession, build: Build | undefined): RowStatus {
  const ending = endingStatus(notices.stopPhaseOf(session.id))
  const failed = hasFailed(build, !session.id && !!terminalStore.newSession?.failure)
  if (ending)
    return { status: ending.text, statusTitle: ending.title, statusClass: undefined, busy: true, failed, dot: false }
  const starting = isStarting(build)
  const shownClass = starting || failed ? undefined : statusClass(session.status)
  return {
    status: failed
      ? t.value.environment.common.startFailed
      : startStatusText(session.status, build, { starting, failed }) || words.value.unknown,
    statusTitle: starting || failed ? undefined : sessionStatusTitle(session),
    statusClass: shownClass,
    busy: false,
    failed,
    dot: !!shownClass || failed
  }
}

const rows = computed(() =>
  props.tiles.map((tile): OverviewRow => {
    const { session, provisional } = tile
    const build = session.id ? terminalStore.builds.get(session.id) : terminalStore.newSession?.build
    const worktree = tileWorktree(session)
    const model = shortModel(session.model)
    return {
      tile,
      session,
      title: startTitle(session, build, provisional),
      ...statusOf(session, build),
      openable: provisional || openable(session, terminalStore.openIds),
      menu: isSettled(session, provisional) ? session : undefined,
      inWorkspace: !!session.id && viewPanes.sessionsInArrangement.has(session.id),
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

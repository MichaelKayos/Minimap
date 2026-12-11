<script setup lang="ts">
/**
 * Der Kopf über dem Raster (EnvironmentView.vue): im ganzen Raster
 * OverviewTop.vue, in der Ansicht eines Worktrees oder des Hauptordners
 * WorktreeTop.vue (worktree-management/09, Q28, Q29).
 */
import { useTemplateRef } from 'vue'
import type { SessionStatus } from '../../../../shared/session'
import OverviewTop from './OverviewTop.vue'
import WorktreeTop from './WorktreeTop.vue'
import './overview-top.css'

defineProps<{
  /** Die Ansicht eines Worktrees (`null`: der Hauptordner); ohne sie das ganze Raster. */
  worktree: { path: string | null } | undefined
  environmentPath: string
  tableMode: boolean
  counts: { status: SessionStatus; count: number | undefined }[]
  showCounts: boolean
  statusFilter: SessionStatus | undefined
}>()
const emit = defineEmits<{
  list: [kind: 'archive' | 'ended']
  openLayout: []
  toggle: [status: SessionStatus]
  showAll: []
}>()

const overviewTop = useTemplateRef('overviewTop')
const worktreeTop = useTemplateRef('worktreeTop')

defineExpose({ focusHeading: () => (overviewTop.value ?? worktreeTop.value)?.focusHeading() })
</script>

<template>
  <WorktreeTop
    v-if="worktree"
    :key="worktree.path ?? ''"
    ref="worktreeTop"
    :path="worktree.path"
    :environment-path="environmentPath"
    :counts="counts"
    :show-counts="showCounts"
    :status-filter="statusFilter"
    @toggle="emit('toggle', $event)"
    @show-all="emit('showAll')"
  />
  <OverviewTop
    v-else
    ref="overviewTop"
    :table-mode="tableMode"
    :counts="counts"
    :show-counts="showCounts"
    :status-filter="statusFilter"
    @list="emit('list', $event)"
    @open-layout="emit('openLayout')"
    @toggle="emit('toggle', $event)"
    @show-all="emit('showAll')"
  />
</template>

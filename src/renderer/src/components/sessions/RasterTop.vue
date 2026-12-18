<script setup lang="ts">
/**
 * Der Kopf über dem Raster (EnvironmentView.vue): im ganzen Raster
 * OverviewTop.vue, in der Ansicht eines Worktrees oder des Hauptordners der Kopf
 * aus der Kern-Erweiterung Worktrees (`worktreeView.top`, worktree-management/09, Q28, Q29;
 * erweiterungen/08).
 */
import { useTemplateRef } from 'vue'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import type { SessionStatus } from '../../../../shared/session'
import type { StatusChoice } from '../../sessions/session-identity'
import OverviewTop from './OverviewTop.vue'
import './overview-top.css'

defineProps<{
  /** Die Ansicht eines Worktrees (`null`: der Hauptordner); ohne sie das ganze Raster. */
  worktree: { path: string | null } | undefined
  environmentPath: string
  tableMode: boolean
  counts: { status: SessionStatus; count: number | undefined }[]
  showCounts: boolean
  /** Der gewählte Status aus Zählern und Menü „Filtern“ (app-rahmen/74). */
  statusFilter: readonly StatusChoice[]
}>()
const emit = defineEmits<{
  list: [kind: 'archive' | 'ended']
  openLayout: []
  toggle: [status: SessionStatus]
  showAll: []
}>()

const slots = usePluginSlotsStore()
const overviewTop = useTemplateRef('overviewTop')
const worktreeTop = useTemplateRef<{ focusHeading(): void }>('worktreeTop')

defineExpose({ focusHeading: () => (overviewTop.value ?? worktreeTop.value)?.focusHeading() })
</script>

<template>
  <component
    :is="slots.worktreeView.top"
    v-if="worktree && slots.worktreeView"
    :key="worktree.path ?? ''"
    ref="worktreeTop"
    :path="worktree.path"
    :environment-path="environmentPath"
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

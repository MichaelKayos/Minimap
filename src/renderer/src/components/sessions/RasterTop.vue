<script setup lang="ts">
/**
 * Der Kopf über dem Raster (EnvironmentView.vue): im ganzen Raster
 * OverviewTop.vue, in der Ansicht eines Worktrees oder des Hauptordners der Kopf
 * des Anbieters der Fähigkeit `worktree-view` (`top`, die Worktrees; worktree-management/09, Q28, Q29;
 * erweiterungen/08 und 26).
 */
import { computed, useTemplateRef } from 'vue'
import { useCapabilitiesStore } from '../../stores/capabilities'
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
  toggle: [status: SessionStatus]
  showAll: []
}>()

const capabilities = useCapabilitiesStore()
const view = computed(() => capabilities.get('worktree-view'))
const overviewTop = useTemplateRef('overviewTop')
const worktreeTop = useTemplateRef<{ focusHeading(): void }>('worktreeTop')

defineExpose({ focusHeading: () => (overviewTop.value ?? worktreeTop.value)?.focusHeading() })
</script>

<template>
  <component
    :is="view.top"
    v-if="worktree && view"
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
    @toggle="emit('toggle', $event)"
    @show-all="emit('showAll')"
  />
</template>

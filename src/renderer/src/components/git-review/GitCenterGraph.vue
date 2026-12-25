<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
import { useRowCenters } from '../../composables/use-row-centers'
import { shortHash } from '../../git-bar/commit-labels'
import AppIcon from '../ui/AppIcon.vue'
import { graphLayout, LANE_WIDTH } from '../../git-bar/history-graph'
import { formatTime } from '../../util/format'
import GitHistoryGraph from './GitHistoryGraph.vue'

import type { HistoryRow } from '../../git-bar/history-rows'
const props = defineProps<{ shown: HistoryRow[]; filter: string; activeIndex: number; head: string | null }>()
defineEmits<{ open: [hash: string, event: MouseEvent] }>()
const layout = computed(() => graphLayout(props.shown))
const list = useTemplateRef<HTMLElement>('list')
const centers = useRowCenters(list, '[data-row]')
function focusRow(index: number) {
  list.value?.querySelector<HTMLButtonElement>(`[data-row="${index}"]`)?.focus()
}
defineExpose({ focusRow })
const messages = useGitCenterMessages()
const t = computed(() => messages.value.gitBar)
const c = computed(() => messages.value.gitCenter)
</script>
<template>
  <div ref="list" class="graph-list">
    <GitHistoryGraph v-if="!filter" :rows="shown" :centers="centers" :layout="layout" :head="head" />
    <button
      v-for="({ commit, more: omitted }, i) in shown"
      :key="commit.hash"
      class="row"
      :data-row="i"
      :tabindex="i === Math.max(0, activeIndex) ? 0 : -1"
      @keydown.down.prevent="focusRow(i + 1)"
      @keydown.up.prevent="focusRow(i - 1)"
      @keydown.home.prevent="focusRow(0)"
      @keydown.end.prevent="focusRow(shown.length - 1)"
      :style="{ paddingLeft: filter ? '12px' : (layout.widths[i] ?? 1) * LANE_WIDTH + 22 + 'px' }"
      :aria-pressed="activeIndex === i"
      @click="$emit('open', commit.hash, $event)"
    >
      <AppIcon name="right" class="row-arrow" />
      <strong>{{ commit.subject }}</strong>
      <small v-if="commit.refs.length">{{ commit.refs.join(' · ') }}</small>
      <small
        >{{ shortHash(commit.hash) }} · {{ commit.author }} · {{ formatTime(commit.time) }}
        {{ commit.parents.length > 1 ? c.merge : '' }}</small
      >
      <small v-if="omitted && !filter">{{ t.history.more(omitted) }}</small>
    </button>
  </div>
</template>

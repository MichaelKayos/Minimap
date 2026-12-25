<script setup lang="ts">
import { computed } from 'vue'
import { isFastlane } from '../../../../shared/pr-labels'
import { githubOf } from '../../../../shared/pr-platform'
import type { PullRequest } from '../../../../shared/pull-requests'
import { usePrMessages } from '../../composables/use-pr-messages'
import type { usePrRanking } from '../../composables/use-pr-ranking'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { active, nameOf, prState } from '../../pull-requests/list'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import PrSchedule from './PrSchedule.vue'
import AppIcon from '../ui/AppIcon.vue'
const props = defineProps<{
  pr: PullRequest
  count: number
  context: string
  stage: string
  ranking: ReturnType<typeof usePrRanking>
}>()
const store = usePullRequestsStore()
const actions = useSidebarActions()
const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
const { editing, moving, marker, peers, move, step, start, over, drop, finish } = props.ranking
const busy = computed(() => store.saving || store.loading)
const disabled = computed(() => busy.value || props.count < 2)
const rankable = computed(() => active(props.pr) && store.sort === 'rank')
const expanded = computed(() => editing.value === props.pr.id && rankable.value)
const first = computed(() => busy.value || peers(props.pr)[0] === props.pr.id)
const last = computed(() => busy.value || peers(props.pr).at(-1) === props.pr.id)
const subtitle = computed(() =>
  [props.context, props.pr.assignees.join(', ') || props.pr.platform?.author].filter(Boolean).join(' · ')
)
const fastlane = computed(() => isFastlane(githubOf(props.pr)?.labels ?? []))
const status = computed(() => {
  const platform = props.pr.platform && m.value.platforms[props.pr.platform.kind]
  const lane = fastlane.value && t.value.workflow.features.fastlane
  return [platform, m.value[prState(props.pr)], lane].filter(Boolean).join(' · ')
})
</script>
<template>
  <div
    :key="pr.id"
    class="pr-row item"
    :data-board="store.grouped"
    :class="{
      dragging: moving === pr.id,
      before: marker?.id === pr.id && !marker.after,
      after: marker?.id === pr.id && marker.after
    }"
    @dragover="over($event, pr)"
    @drop="drop($event, pr)"
  >
    <button
      v-if="rankable"
      class="button quiet grip"
      :id="'pr-rank-' + pr.id"
      :aria-label="m.rank + ' ' + store.ranks.get(pr.id) + ' · ' + nameOf(pr)"
      :title="m.grip"
      :aria-expanded="editing === pr.id"
      :disabled="disabled"
      aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
      draggable="true"
      @dragstart="start($event, pr)"
      @dragend="finish"
      @click="editing = editing === pr.id ? undefined : pr.id"
      @keydown.esc="editing = undefined"
      @keydown.alt.up.prevent="step(pr, -1)"
      @keydown.alt.down.prevent="step(pr, 1)"
    >
      <AppIcon name="grip" />{{ store.ranks.get(pr.id) }}
    </button>
    <span v-else class="grip">{{ store.ranks.get(pr.id) ?? '–' }}</span>
    <button
      class="button quiet"
      :aria-label="m.favorite + ' · ' + nameOf(pr)"
      :aria-pressed="pr.favorite"
      :disabled="busy"
      @click="store.change({ kind: 'favorite', id: pr.id })"
    >
      {{ pr.favorite ? '★' : '☆' }}
    </button>
    <div class="pr-entry">
      <button class="pr-title" @click="store.open(pr.id)">{{ nameOf(pr) }}</button>
      <button v-if="pr.contextId" class="pr-source" @click="actions.openWorkContext(pr.contextId)">
        {{ subtitle }}</button
      ><small v-else>{{ subtitle }}</small>
    </div>
    <PrSchedule :pr="pr" compact />
    <div class="state">{{ stage }}<small>{{ status }}</small></div>
    <div v-if="expanded" class="pr-row controls" @keydown.esc="editing = undefined">
      <button class="button" :disabled="first" @click="move(pr, 0)">
        {{ m.first }}
      </button>
      <button class="button" :disabled="first" @click="step(pr, -1)">{{ m.up }}</button>
      <button class="button" :disabled="last" @click="step(pr, 1)">
        {{ m.down }}
      </button>
      <button class="button quiet" @click="editing = undefined">{{ m.finish }}</button>
    </div>
  </div>
</template>
<style scoped>
.item {
  position: relative;
  padding: 4px 0;
  border-top: 1px solid var(--line);
  gap: 3px;
}
.grip {
  width: 55px;
  box-sizing: border-box;
  font-variant-numeric: tabular-nums;
  justify-content: center;
  display: inline-flex;
  color: var(--muted);
}
.grip:enabled {
  cursor: grab;
}
.grip :deep(svg) {
  pointer-events: none;
}
.item.dragging {
  opacity: 0.55;
}
.item.before::before,
.item.after::after {
  content: '';
  position: absolute;
  inset-inline: 0;
  height: 2px;
  background: var(--accent);
  pointer-events: none;
}
.item.before::before {
  top: -1px;
}
.item.after::after {
  bottom: -1px;
}
.controls {
  width: 100%;
  margin-bottom: 6px;
}
.pr-entry {
  flex: 1;
  min-width: 100px;
}
.pr-title,
.pr-source {
  display: block;
  text-align: start;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  overflow-wrap: anywhere;
}
.pr-source {
  font-size: var(--text-s);
  color: var(--muted);
}
.pr-source:hover,
.pr-title:hover {
  text-decoration: underline;
}
.state {
  text-align: end;
}
.item[data-board='true'] .pr-entry {
  min-width: 100%;
}
.item[data-board='true'] .state {
  text-align: start;
  padding: 4px 8px;
}
@container (max-width:480px) {
  .pr-entry {
    min-width: calc(100% - 112px);
  }
  .state {
    text-align: start;
    padding-left: 8px;
  }
  .state small {
    display: inline;
    margin-left: 6px;
  }
}
</style>

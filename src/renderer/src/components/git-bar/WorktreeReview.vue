<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import type { PaneId } from '../../../../shared/pane'
import type { WorktreeDetails } from '../../../../shared/git/worktree-details'
import { useReviewNavigation } from '../../composables/use-review-navigation'
import type { FileAcceptance } from '../../composables/use-file-acceptance'
import type { TicketNotes } from '../../composables/use-ticket-notes'
import { useLineNotes } from '../../composables/use-line-notes'
import ReviewNoteEditor from '../workflow/ReviewNoteEditor.vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorktreeReview } from '../../composables/use-worktree-review'
import type { ReviewFile } from '../../git-bar/review-files'
import GitDiffHeader from './GitDiffHeader.vue'
import ReviewDiffLines from './ReviewDiffLines.vue'
import ReviewNavigationBar from './ReviewNavigationBar.vue'
import ReviewFileMenu from './ReviewFileMenu.vue'
import './worktree-review-controls.css'
import LoadingNotice from '../ui/LoadingNotice.vue'

const props = defineProps<{
  worktree: string
  review?: FileAcceptance
  notes?: TicketNotes | undefined
  pane?: PaneId
  initial?: Pick<ReviewFile, 'path' | 'source'>
  details?: WorktreeDetails
}>()
const emit = defineEmits<{ select: [file: ReviewFile] }>()
const t = useMessages()
const words = computed(() => t.value.gitBar.review)
const labels = computed(() => t.value.environment.worktree.details)
const model = useWorktreeReview(props)
const { head, current, view, gaps, reason, content, fileMode, showFile } = model
const scrollArea = useTemplateRef('scrollArea')
const { query, filter, group, found, at, next, stamp, scrolled, select } = useReviewNavigation(
  model,
  props.review,
  scrollArea,
  props.initial
)
const lines = useLineNotes(model, props.notes, scrollArea)
const { range } = lines
const editor = computed(() => {
  const anchor = props.notes?.editor?.anchor
  return anchor?.kind === 'lines' && anchor.path === current.value?.path
})
const diffKey = computed(() => current.value?.source + ':' + current.value?.path)
const navigation = useTemplateRef('navigation')
const menu = useTemplateRef('menu')
const visible = ref<boolean>()
const facts = computed(() => {
  const file = current.value
  if (!file) return []
  const change = labels.value.changes[file.change === 'untracked' ? 'added' : file.change]
  const result = [
    file.from ? change + ' · ' + file.from + ' → ' + file.path : change,
    file.source === 'open' || showFile.value ? t.value.gitBar.diff.working : head.value
  ]
  if (view.value) {
    const lines = view.value.hunks.flatMap((hunk) => hunk.lines)
    result.push(
      '+' + lines.filter((l) => l.kind === 'added').length + ' −' + lines.filter((l) => l.kind === 'removed').length
    )
  }
  return result
})
function choose(target: number | ReviewFile) {
  const file = typeof target === 'number' ? found.value[target] : target
  if (!file) return
  select(file)
  emit('select', file)
  navigation.value?.focus({ preventScroll: true })
}
function toggle() {
  visible.value = !(visible.value ?? menu.value?.getBoundingClientRect().width !== 0)
}
</script>
<template>
  <div
    class="pane-shell review"
    @keydown.alt.up.exact.stop.prevent="choose(at - 1)"
    @keydown.alt.down.exact.stop.prevent="choose(at + 1)"
  >
    <GitDiffHeader :pane="pane" :title="current?.path ?? words.files" :facts="facts">
      <slot v-if="current" name="actions" :file="current" :view="view" />
    </GitDiffHeader>
    <nav v-if="current" ref="navigation" class="navigation" tabindex="-1" :aria-label="words.files">
      <ReviewNavigationBar
        :current="current"
        :total="found.length"
        :at="at"
        :visible="visible"
        :show-file="showFile"
        :stamp="stamp"
        :next="next"
        :review="review"
        v-model:file-mode="fileMode"
        @choose="choose"
        @toggle="toggle"
      />
    </nav>
    <div class="body">
      <div v-if="current" ref="menu" class="files" :class="{ shown: visible === true, hidden: visible === false }">
        <ReviewFileMenu
          :review="review"
          :at="at"
          :found="found"
          v-model:query="query"
          v-model:filter="filter"
          v-model:group="group"
          @choose="choose"
        />
      </div>
      <div
        ref="scrollArea"
        @keydown.ctrl.enter.prevent="range"
        @keydown.meta.enter.prevent="range"
        @scroll="scrolled"
        :key="diffKey"
        class="diff"
        tabindex="0"
        :aria-label="current?.path"
      >
        <p v-if="reason" role="status">{{ words.reason[reason] }}</p>
        <pre v-else-if="showFile && content !== undefined">{{ content }}</pre>
        <LoadingNotice v-else-if="!view" :label="labels.reading" />
        <p v-else-if="!view.hunks.length">{{ t.gitBar.diff.empty }}</p>
        <ReviewDiffLines
          v-else-if="current"
          :current="current"
          :view="view"
          :gaps="gaps"
          :enabled="!!notes"
          :lines="lines"
        >
          <template #line="data"><slot name="line" v-bind="data" /></template>
        </ReviewDiffLines>
      </div>
    </div>
    <ReviewNoteEditor v-if="notes && editor" :model="notes" />
  </div>
</template>
<style scoped>
.review {
  container-type: inline-size;
  height: 100%;
  flex: 1;
}
.navigation,
.body {
  display: flex;
  align-items: center;
}
.navigation {
  padding: 6px 10px;
  gap: 4px;
  flex-wrap: wrap;
  border-bottom: 1px solid var(--line);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}
.navigation:focus-visible {
  outline-offset: -2px;
}
.body {
  align-items: stretch;
  min-height: 0;
  flex: 1;
}
.files {
  width: min(32%, 260px);
  overflow: auto;
  padding: 6px;
  border-right: 1px solid var(--line);
}
.files.hidden {
  display: none;
}
.diff {
  min-width: 0;
  flex: 1;
  overflow: auto;
  padding: 8px 0 24px;
  font: var(--text-s)/1.6 var(--mono);
}
.diff p,
pre {
  margin: 0;
  padding: 12px;
}
.diff p {
  color: var(--muted);
  font-family: var(--sans);
}
@container (max-width:640px) {
  .body {
    flex-direction: column;
  }
  .files:not(.shown) {
    display: none;
  }
  .files {
    width: auto;
    max-height: 40%;
    border-bottom: 1px solid var(--line);
  }
}
</style>

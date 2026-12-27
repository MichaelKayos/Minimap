<script setup lang="ts">
import { computed, onMounted, useTemplateRef, watch } from 'vue'
import type { GuidedReview } from '../../composables/use-guided-review'
import type { RepeatChecks } from '../../composables/use-repeat-checks'
import type { ReviewContext } from '../../composables/use-review-actions'
import BugLinks from './BugLinks.vue'
import GuideSummary from './GuideSummary.vue'
import { useMessages } from '../../composables/use-i18n'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import GuideNavigation from './GuideNavigation.vue'
import GuidePoint from './GuidePoint.vue'
import GuideVerdict from './GuideVerdict.vue'

const props = defineProps<{ guide: GuidedReview; context: ReviewContext; repeats: RepeatChecks }>()
defineEmits<{ details: []; inspect: [index?: number] }>()
const t = useMessages()
const words = computed(() => t.value.workflow.guide)
const point = computed(() => props.guide.current)
const changes = computed(() => props.context.changes)
/** Die Änderungen des Tickets zeigt die Erweiterung Git (architecture/134). */
const pluginSlots = usePluginSlotsStore()
const heading = useTemplateRef('heading')
const body = useTemplateRef('body')
function focus() {
  heading.value?.focus({ preventScroll: true })
}
onMounted(() => {
  focus()
  if (body.value) body.value.scrollTop = props.guide.scroll
})
watch(
  () => point.value?.id,
  () => {
    focus()
    if (body.value) body.value.scrollTop = 0
  },
  { flush: 'post' }
)
function toggle() {
  if (props.guide.diff) props.guide.closeDiff()
  else props.guide.openDiff()
}
function key(event: KeyboardEvent) {
  if (event.defaultPrevented || props.guide.paused || event.altKey || event.metaKey || event.ctrlKey) return
  if (event.target instanceof HTMLElement && event.target.closest('input,textarea,select,[contenteditable=true]'))
    return
  if (event.key === 'Escape' && props.guide.diff) {
    toggle()
    focus()
  } else if (['ArrowRight', 'j', 'J'].includes(event.key) && point.value) props.guide.move(1)
  else if (['ArrowLeft', 'k', 'K'].includes(event.key)) props.guide.move(-1)
  else return
  event.preventDefault()
  event.stopPropagation()
}
</script>
<template>
  <div
    ref="body"
    class="body guided"
    :inert="guide.paused"
    @keydown="key"
    @scroll="guide.rememberScroll(body?.scrollTop ?? 0)"
  >
    <section class="guide-sheet" :class="{ expanded: guide.diff }">
      <GuideNavigation :guide="guide" :changes="changes" @toggle="toggle" />
      <h2 ref="heading" tabindex="-1" :class="{ 'visually-hidden': !point }">
        {{ point?.title ?? words.decisionTitle }}
      </h2>
      <slot v-if="point" name="point" :point="point" />
      <template v-if="guide.diff">
        <p v-if="point">{{ point.expected }}</p>
        <div class="embedded">
          <component
            :is="pluginSlots.panes.ticketChanges"
            v-if="pluginSlots.panes.ticketChanges"
            :ticket="context.ticket"
            :changes="changes"
            :notes="context.notes"
            v-bind="guide.file ? { initial: guide.file } : {}"
          />
        </div>
      </template>
      <GuidePoint
        v-else-if="point"
        :point="point"
        :context="context"
        :guide="guide"
        :repeats="repeats"
        @details="$emit('details')"
        @inspect="$emit('inspect')"
      />
      <GuideSummary v-else @inspect="$emit('inspect', $event)" :guide="guide" :decision="context.decision"
        ><BugLinks :ticket="context.ticket"
      /></GuideSummary>
      <GuideVerdict v-if="point" :guide="guide" :point="point" />
      <slot v-else name="actions" />
    </section>
  </div>
</template>
<style scoped>
.guided {
  min-height: 0;
  overflow: auto;
}
.guided[inert] {
  opacity: 0.62;
}
.guide-sheet {
  width: min(100%, 790px);
  margin-inline: auto;
  padding-block: clamp(16px, 4vh, 44px) 20px;
  overflow-wrap: anywhere;
}
.expanded {
  width: 100%;
  padding-top: 12px;
}
h2 {
  font-size: var(--text-l);
  margin: 0 0 16px;
  line-height: 1.45;
}
h2:focus {
  outline: none;
}
.embedded {
  height: clamp(280px, 48vh, 760px);
  border: 1px solid var(--line);
  min-height: 0;
}
</style>

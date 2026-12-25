<script setup lang="ts">
/**
 * Eine Diagrammdatei als Story (agent-driven-interactions/74): links die Schritte, daneben Überschrift, Text und Bild
 * (`DiagramStepPicture.vue`). Nur zum Lesen. Dieselbe Story wie auf der Seite, die
 * `diagrams.mjs story` schreibt, mit den Bildern aus demselben Zeichner.
 */
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import type { PaneId } from '../../../../shared/pane'
import { useDiagramStory } from '../../composables/use-diagram-story'
import { useMessages } from '../../composables/use-i18n'
import type { ViewMode } from '../../preview/file-view'
import LoadingNotice from '../ui/LoadingNotice.vue'
import DiagramStepPicture from './DiagramStepPicture.vue'
import DiagramStoryBar from './DiagramStoryBar.vue'
import DiagramStorySteps from './DiagramStorySteps.vue'

// Das Feld gibt jeder Ansicht auch `active` und `close`; zum Lesen braucht sie beides nicht, und es soll nicht am DOM landen.
defineOptions({ inheritAttrs: false })
const props = defineProps<{ path: string; pane: PaneId }>()
const emit = defineEmits<{ mode: [mode: ViewMode] }>()

const t = useMessages()
const { mode, story, at, stop, picture, failed, sources, go } = useDiagramStory({ path: props.path, pane: props.pane })
watch(mode, (now) => emit('mode', now), { immediate: true })

const titles = computed(() => (story.value?.stops ?? []).map(({ title }) => title))
const count = computed(() => titles.value.length)
const heading = useTemplateRef<HTMLElement>('heading')
const scroller = useTemplateRef<HTMLElement>('scroller')

/** Wechselt den Schritt; der Fokus geht auf seine Überschrift, damit auch eine Vorlesehilfe ihn nennt. */
async function show(to: number): Promise<void> {
  const before = at.value
  go(to)
  if (at.value === before) return
  await nextTick()
  scroller.value?.scrollTo?.({ top: 0 })
  heading.value?.focus({ preventScroll: true })
}

function onKey(event: KeyboardEvent): void {
  if (event.target instanceof HTMLSelectElement) return
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const to = { ArrowLeft: at.value - 1, ArrowRight: at.value + 1, Home: 0, End: count.value - 1 }[event.key]
  // Ein Bild, das breiter ist als das Feld, rollt mit den Pfeiltasten.
  const frame = (event.target as HTMLElement).closest('.picture')
  if (to === undefined || (frame && frame.scrollWidth > frame.clientWidth)) return
  event.preventDefault()
  void show(to)
}
</script>

<template>
  <div class="diagram-story" role="group" :aria-label="story?.title ?? t.diagramView.title" @keydown="onKey">
    <LoadingNotice v-if="mode === 'loading'" class="wait" :label="t.diagramView.loading" />
    <template v-else-if="story && stop">
      <div class="story-layout">
        <DiagramStorySteps v-if="count > 1" :at="at" :titles="titles" @go="show" />
        <div ref="scroller" class="step">
          <h2 ref="heading" tabindex="-1">{{ stop.title }}</h2>
          <p v-if="stop.text" class="text">{{ stop.text }}</p>
          <p v-if="failed" class="notice-banner" role="alert">{{ t.diagramView.failed }}</p>
          <DiagramStepPicture v-if="picture" :key="at" :picture="picture" :sources="sources" />
        </div>
      </div>
      <DiagramStoryBar v-if="count > 1" :at="at" :titles="titles" @go="show" />
    </template>
  </div>
</template>

<style scoped>
.diagram-story {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  height: 100%;
  container-type: inline-size;
}
.wait {
  margin: auto;
}
.story-layout {
  display: flex;
  flex: 1;
  min-height: 0;
}
.step {
  flex: 1;
  min-width: 0;
  padding: 24px clamp(16px, 3.2cqw, 40px);
  overflow-y: auto;
}
.step h2 {
  margin: 0;
  font-size: var(--text-display);
  line-height: 1.2;
  text-wrap: balance;
}
.step h2:focus {
  outline: none;
}
.text {
  max-width: 68ch;
  margin: 6px 0 0;
  font-size: var(--text-l);
  line-height: 1.5;
  text-wrap: pretty;
}
@container (width < 1120px) {
  .step {
    padding-inline: 16px;
  }
}
</style>

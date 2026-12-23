<script setup lang="ts">
/**
 * Die Fläche eines Vergleichs (agent-driven-interactions/36): Bedienung und Seiten. Sie misst ihre eigene Breite;
 * unter `COMPARE_NARROW_WIDTH` stehen die Seiten untereinander, und Ausrichtung und Aufteilung entfallen, statt
 * wirkungslos dazustehen. Vor der ersten Messung gilt die Fläche als breit.
 */
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import type { ComposeLeaf } from '../../../../shared/interactions/quick/compose-tree'
import { useMessages } from '../../composables/use-i18n'
import {
  COMPARE_NARROW_WIDTH,
  compareLayout,
  compareSides,
  type CompareSide,
  type CompareState
} from '../../interactions/compare-view'
import ComparePanes from './ComparePanes.vue'
import CompareTools from './CompareTools.vue'

const props = defineProps<{ leaf: ComposeLeaf & { kind: 'compare' }; fullscreen?: boolean }>()
const state = defineModel<CompareState>('state', { required: true })
const emit = defineEmits<{ fullscreen: [] }>()

const t = useMessages()
const root = useTemplateRef<HTMLElement>('root')
const narrow = ref(false)
const sides = computed(() => compareSides(props.leaf))
const labels = computed((): Record<CompareSide, string> => ({
  first: props.leaf.versions[0]?.label ?? '',
  second: props.leaf.versions[1]?.label ?? ''
}))
const layout = computed(() => compareLayout(state.value, narrow.value))
const counts = computed(() => t.value.interactions.compare.counts(sides.value.removed, sides.value.added))

let observer: ResizeObserver | undefined
onMounted(() => {
  if (!root.value) return
  observer = new ResizeObserver((entries) => {
    const width = entries.at(-1)?.contentRect.width
    if (width !== undefined && width > 0) narrow.value = width < COMPARE_NARROW_WIDTH
  })
  observer.observe(root.value)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div
    ref="root"
    class="compare-stage"
    :class="{ fullscreen, narrow }"
    :data-narrow="narrow || undefined"
    data-test="compare-stage"
  >
    <CompareTools
      v-model:state="state"
      :layout="layout"
      :labels="labels"
      :counts="counts"
      :fullscreen="fullscreen"
      @fullscreen="emit('fullscreen')"
    />
    <ComparePanes :sides="sides" :labels="labels" :layout="layout" :ratio="state.ratio" :sync="state.sync" />
  </div>
</template>

<style scoped>
.compare-stage {
  display: grid;
  gap: 8px;
  min-width: 0;
}

.compare-stage.fullscreen {
  --compare-height: calc(100vh - 180px);
}
</style>

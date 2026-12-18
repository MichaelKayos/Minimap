<script setup lang="ts">
import { computed, onScopeDispose, onUpdated, useTemplateRef, watch } from 'vue'
const props = defineProps<{ field: HTMLTextAreaElement | null; text: string; skills: string[] }>()
const layer = useTemplateRef('layer')
const parts = computed(() => {
  const selected = new Set(props.skills)
  const values = []
  let start = 0
  for (const match of props.text.matchAll(/(?:^|(?<=\s))\/[\w.-]+(?=\s|$)/g)) {
    if (!selected.has(match[0])) continue
    values.push({ before: props.text.slice(start, match.index), token: match[0], index: match.index })
    start = match.index + match[0].length
  }
  return values
})
// Nur die farbigen Namen über das echte Eingabefeld legen. Auswahl und Schreibmarke bleiben im Feld.
function sync() {
  const el = layer.value
  const field = props.field
  if (!el || !field) return
  el.style.width = field.clientWidth + 'px'
  el.style.transform = 'translateY(' + -field.scrollTop + 'px)'
}
let observer: ResizeObserver | undefined
watch(
  () => props.field,
  (field) => {
    observer?.disconnect()
    if (!field || typeof ResizeObserver === 'undefined') return
    observer = new ResizeObserver(sync)
    observer.observe(field)
    sync()
  },
  { immediate: true, flush: 'post' }
)
onScopeDispose(() => observer?.disconnect())
onUpdated(sync)
defineExpose({ sync })
</script>
<template>
  <div class="clip" aria-hidden="true">
    <div class="skill-text" ref="layer">
      <template v-for="part in parts" :key="part.index">{{ part.before }}<span>{{ part.token }}</span></template>
    </div>
  </div>
</template>
<style scoped>
.clip {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  user-select: none;
}
.clip .skill-text {
  color: transparent;
}
.skill-text span {
  color: var(--accent);
}
@media (forced-colors: active) {
  .clip {
    display: none;
  }
}
</style>

<script setup lang="ts">
/** Ein langer Text, zuerst nur sein Anfang; ein Knopf zeigt den Rest. Passt er ganz hin, fehlt der Knopf. */
import { onBeforeUnmount, onMounted, ref, useId, useTemplateRef } from 'vue'
import { useRemoteText } from '../../composables/use-remote-text'

defineSlots<{ default(): unknown }>()
const t = useRemoteText()
const id = useId()
const box = useTemplateRef('box')
const open = ref(false)
const long = ref(false)
const observer = new ResizeObserver(() => {
  const { value: element } = box
  if (element && !open.value) long.value = element.scrollHeight > element.clientHeight + 1
})
onMounted(() => {
  if (box.value) observer.observe(box.value)
})
onBeforeUnmount(() => observer.disconnect())
</script>

<template>
  <div :id="id" ref="box" :class="{ clipped: !open, long }"><slot /></div>
  <button
    v-if="long"
    type="button"
    class="button quiet more"
    :aria-expanded="open"
    :aria-controls="id"
    @click="open = !open"
  >
    {{ open ? t.less : t.more }}
  </button>
</template>

<style scoped>
.clipped {
  max-height: 12.5em;
  overflow: hidden;
}

.clipped.long {
  mask-image: linear-gradient(to bottom, black calc(100% - 3em), transparent);
}

.more {
  margin-left: -12px;
}
</style>

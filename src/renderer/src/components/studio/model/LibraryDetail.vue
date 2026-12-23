<script setup lang="ts">
import { computed, ref } from 'vue'
import LibraryFacts from './LibraryFacts.vue'
import BuiltInIndex from './BuiltInIndex.vue'
import { useProductMessages } from '../../../composables/use-product-messages'
import type { ModelEntry } from '../../../studio/model-library'
const props = defineProps<{
  current: ModelEntry
  environment?: string | undefined
  revision: number
  canBack: boolean
}>()
const emit = defineEmits<{ open: [entry: ModelEntry]; back: [] }>()
const t = useProductMessages()
const technical = ref(false)
const source = computed(() =>
  props.environment ? (props.current.own ? t.value.own : t.value.builtin) : t.value.example
)
const builtin = computed(() => {
  const id = props.current?.id
  if (props.environment && (id === 'studio:marker' || id === 'studio:workflow')) return id
  return undefined
})
const destination = computed(() => (props.current?.status ? undefined : props.current?.page))

const labels = { objects: 'showObject', rules: 'showRule', workflows: 'showWorkflow' } as const
</script>
<template>
  <article :data-entry="current.id">
    <div class="detail-tools">
      <button v-if="canBack" type="button" class="button" @click="emit('back')">← {{ t.back }}</button>
      <label><input v-model="technical" type="checkbox" /> {{ t.technical }}</label>
    </div>
    <template v-if="current.status !== 'denied'">
      <small>{{ t[current.kind] }} · {{ source }}</small>
      <h3>{{ current.title }}</h3>
      <p>{{ current.text }}</p>
      <p v-if="current.status" role="status">{{ t[current.status] }}</p>
      <LibraryFacts :current="current" :revision="revision" :technical="technical" />
      <button v-if="destination" type="button" class="button primary" @click="emit('open', current)">
        {{ t[labels[destination]] }}
      </button>
      <section v-if="builtin">
        <h4>{{ t.entries }}</h4>
        <BuiltInIndex :key="current.id" :environment="environment" :type="builtin" />
      </section>
      <slot />
    </template>
    <p v-else>{{ t.lockedInfo }}</p>
  </article>
</template>
<style scoped>
article {
  overflow-wrap: anywhere;
  max-width: 680px;
}
.detail-tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}
label,
small {
  font-size: var(--text-s);
  color: var(--muted);
}
h3 {
  font-size: 1.55em;
  line-height: 1.25;
  margin: 6px 0;
}
p {
  line-height: 1.55;
}
h4 {
  margin: 20px 0 6px;
}
</style>

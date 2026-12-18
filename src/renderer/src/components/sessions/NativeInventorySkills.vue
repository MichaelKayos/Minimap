<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { Draft } from '../../sessions/native-queue'
const props = defineProps<{
  draft: Draft
  catalog: 'idle' | 'checking' | 'unavailable' | 'ready'
  skills: string[]
  canCheck: boolean
  supported: boolean
}>()
defineEmits<{ check: []; add: [id: string] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeInventory)
const pending = computed(() => props.catalog === 'checking')
const added = computed(
  () => new Set(props.draft.references.filter((item) => item.kind === 'skill').map((item) => item.id))
)
const problem = computed(() => {
  if (!props.supported) return t.value.unsupported
  if (!props.canCheck) return t.value.idle
  if (props.catalog === 'unavailable') return t.value.unavailable
  if (props.catalog === 'ready' && !props.skills.length) return t.value.emptyRuntime
  return undefined
})
</script>
<template>
  <button v-if="canCheck" type="button" :disabled="pending" class="button check" @click="$emit('check')">
    {{ pending ? t.checking : t.check }}
  </button>
  <p v-if="problem" role="status">{{ problem }}</p>
  <ul v-if="skills.length" :aria-label="t.locations.runtime">
    <li v-for="id in skills" :key="id">
      <div><bdi>{{ id }}</bdi><small>{{ t.locations.runtime }}</small></div>
      <button type="button" class="button quiet" :disabled="!canCheck || added.has(id)" @click="$emit('add', id)">
        {{ added.has(id) ? t.included : t.add }}
      </button>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { officeFile } from '../../../../shared/sessions/native-context'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{ collision: File | undefined; attachments: File[] }>()
const emit = defineEmits<{ resolve: [replace: boolean] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeReferences)
const converted = computed(() => props.attachments.some((file) => officeFile.test(file.name)))
</script>

<template>
  <div v-if="collision" class="collision">
    <span role="alert">{{ collision.name }} · {{ t.collision }}</span>
    <button type="button" class="button" @click="emit('resolve', false)">{{ t.keep }}</button>
    <button type="button" class="button" @click="emit('resolve', true)">{{ t.replace }}</button>
  </div>
  <div v-if="converted" class="hint">{{ t.converted }}</div>
</template>

<style scoped>
.hint,
.collision {
  font-size: var(--text-m);
  color: var(--muted);
  padding: 4px;
  overflow-wrap: anywhere;
}
.collision {
  display: flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  flex-wrap: wrap;
}
</style>

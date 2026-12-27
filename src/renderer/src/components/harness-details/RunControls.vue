<script setup lang="ts">
import { computed } from 'vue'
import { useHarnessMessages } from '../../composables/use-harness-messages'
defineProps<{ mode: string; updateNotice: string; missing: boolean }>()
const frozen = defineModel<boolean>({ required: true })
defineEmits<{ reload: []; follow: [] }>()
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)
</script>
<template>
  <div class="controls">
    <b>{{ mode }}</b>
    <span role="status">{{ updateNotice }}</span>
    <template v-if="frozen">
      <button class="button small" :disabled="missing" @click="$emit('reload')">{{ c.refresh }}</button>
      <button class="button small" @click="$emit('follow')">{{ c.follow }}</button>
    </template>
    <button v-else class="button small" @click="frozen = true">{{ c.pin }}</button>
  </div>
</template>
<style scoped>
.controls {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 20px;
}
span {
  flex: 1;
  color: var(--muted);
}
b {
  color: var(--accent);
}
@container (max-width:740px) {
  .controls {
    gap: 6px;
    margin-bottom: 8px;
  }
}
</style>

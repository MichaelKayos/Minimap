<script setup lang="ts">
import { computed, ref } from 'vue'
import type { GitPublishOutcome } from '../../../../shared/sessions/native-git'
import { useMessages } from '../../composables/use-i18n'
defineProps<{ value: Extract<GitPublishOutcome, { action: 'feedback' }>; disabled: boolean }>()
defineEmits<{ append: [selection: number[]] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeGit)
const chosen = ref<number[]>([])
</script>
<template>
  <div>
    <div class="top">
      <strong>{{ t.action.create }} #{{ value.number }}</strong>
      <button
        v-if="value.items.length"
        type="button"
        class="button primary"
        :disabled="disabled || !chosen.length"
        @click="$emit('append', chosen)"
      >
        {{ t.add }} ({{ chosen.length }})
      </button>
    </div>
    <p role="status" v-if="value.partial">{{ t.partial }}</p>
    <p v-else-if="!value.items.length">{{ t.none }}</p>
    <label v-for="(item, index) in value.items" :key="index">
      <input type="checkbox" v-model="chosen" :value="index" :disabled="disabled" />
      <span
        ><b>{{ t.kind[item.kind] }}</b> · <bdi>{{ item.heading }}</bdi
        ><span v-if="item.body" class="body" dir="auto">{{ item.body }}</span></span
      >
    </label>
  </div>
</template>
<style scoped>
.top {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: space-between;
  margin-bottom: 8px;
}
label {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 10px 0;
  border-top: 1px solid var(--line);
  overflow-wrap: anywhere;
  cursor: pointer;
}
.body {
  display: block;
  color: var(--muted);
  white-space: pre-wrap;
  margin-top: 4px;
  user-select: text;
}
</style>

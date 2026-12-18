<script setup lang="ts">
import { computed } from 'vue'
import type { TeamEvidence } from '../../../../shared/sessions/native-team'
import { useMessages } from '../../composables/use-i18n'
defineProps<{ evidence: TeamEvidence }>()
const selected = defineModel<string[]>({ required: true })
const messages = useMessages()
const t = computed(() => messages.value.nativeTeam)
</script>
<template>
  <div class="excerpts">
    <strong>{{ t.evidence }} ({{ selected.length }})</strong>
    <p v-if="evidence.partial">{{ t.limited }}</p>
    <p v-if="!evidence.items.length">{{ t.noEvidence }}</p>
    <div v-for="item in evidence.items" :key="item.key" class="excerpt">
      <label
        ><input v-model="selected" type="checkbox" :value="item.key" />{{ t[item.kind] }} ·
        <bdi>{{ item.label }}</bdi></label
      >
      <pre>{{ item.text }}</pre>
      <small v-if="item.partial">{{ t.partial }}</small>
    </div>
  </div>
</template>
<style scoped>
.excerpts {
  max-height: 30vh;
  overflow: auto;
  padding-right: 4px;
}
.excerpt {
  margin-top: 8px;
  padding: 8px;
  background: var(--inset);
  border-radius: var(--radius-m);
}
label {
  cursor: pointer;
  overflow-wrap: anywhere;
  user-select: text;
}
input {
  margin-right: 6px;
}
pre {
  margin: 6px 0 0;
  color: var(--muted);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: text;
  max-height: 12em;
  overflow: auto;
  font: var(--text-s)/1.45 var(--mono);
}
small {
  color: var(--amber);
}
</style>

<script setup lang="ts">
/** Der Anfang eines leeren Verlaufs, aus `NativeTranscript` gelöst: Überschrift, der Ordner der Session und ein Hinweis. */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'

defineProps<{ folder: string | undefined }>()

const messages = useMessages()
const t = computed(() => messages.value.nativeChat)
</script>

<template>
  <div class="empty">
    <h2>{{ t.empty }}</h2>
    <p v-if="folder" class="folder"><AppIcon name="folder" /><bdi>{{ folder }}</bdi></p>
    <p>{{ t.emptyHint }}</p>
  </div>
</template>

<style scoped>
p {
  white-space: pre-wrap;
  margin: 0;
}
.empty {
  margin-block: clamp(12px, 8vh, 72px);
  display: grid;
  gap: 8px;
  color: var(--muted);
}
.empty h2 {
  font-size: var(--text-l);
  margin: 0;
  color: var(--text);
  text-wrap: balance;
}
.folder {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}
.folder :deep(svg) {
  flex: none;
  width: 16px;
  height: 16px;
}
</style>

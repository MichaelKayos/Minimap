<script setup lang="ts">
/** Wovon die Nachricht abzweigt, über dem Eingabefeld: ein Chat oder eine Antwort darin; dort führt das Kreuz zurück ans Ende. */
import { Split } from '@lucide/vue'
import AppIcon from '../../../components/ui/AppIcon.vue'
import { useRemoteText } from '../../composables/use-remote-text'

defineProps<{ text: string; ends?: boolean }>()
defineEmits<{ end: [] }>()
const t = useRemoteText()
</script>

<template>
  <span class="spot"
    ><Split aria-hidden="true" /><span class="truncate">{{ text }}</span
    ><button v-if="ends" type="button" class="icon-button" :aria-label="t.tree.atEnd" @click="$emit('end')">
      <AppIcon name="close" /></button
  ></span>
</template>

<style scoped>
.spot {
  display: flex;
  flex: 1;
  gap: 8px;
  align-items: center;
  min-width: 0;
  padding-left: 10px;
  color: var(--accent);
  font-size: var(--text-m);
}

.truncate {
  flex: 1;
}
</style>

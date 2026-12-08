<script setup lang="ts">
/** Der Inhalt eines Linkknotens: Host und Adresse, ein Klick öffnet sie. Die Wurzel ist `.body` des Knotens. */
import { computed } from 'vue'
import type { CanvasNode } from '../../../../shared/canvas/model'
import { useMessages } from '../../i18n'

const props = defineProps<{ node: CanvasNode }>()
const t = useMessages()

const host = computed(() => {
  try {
    return new URL(props.node.url ?? '').host
  } catch {
    return ''
  }
})
function openLink(): void {
  // Der Hauptprozess prüft die Adresse und gibt sie an den Browser.
  if (props.node.url) window.open(props.node.url)
}
</script>

<template>
  <button type="button" class="body link-card" :title="t.files.canvas.openLink(host)" @click="openLink">
    <strong v-if="host">{{ host }}</strong>
    <span class="url">{{ node.url }}</span>
  </button>
</template>

<style scoped>
.link-card .url {
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.link-card:hover strong {
  color: var(--accent);
}
</style>

<script setup lang="ts">
/**
 * Die Initialen eines Kontakts (Plan, Format: aus Name und ID abgeleitet, kein Bildfeld). Ein ruhiger Ring in einer
 * Bühnenfarbe der Inbox, keine Statusfarbe; Agenten mit eckigem Rahmen, damit Person und Agent auch ohne Farbe zu
 * unterscheiden sind. Für Liste, Karte und Nachrichten.
 */
import { computed } from 'vue'
import '@src/renderer/src/components/agent-inbox/inbox-view.css'
import { accentOf, initials, type ContactKind } from './kontakte'

const props = defineProps<{ id: string; name: string; kind: ContactKind }>()
const letters = computed(() => initials(props.name, props.id))
</script>

<template>
  <span class="contact-mark inbox-accent" :data-accent="accentOf(id)" :data-kind="kind" aria-hidden="true">{{
    letters
  }}</span>
</template>

<style scoped>
.contact-mark {
  display: inline-grid;
  flex: none;
  place-items: center;
  box-sizing: border-box;
  width: 24px;
  height: 24px;
  margin-inline-end: 8px;
  border: 1px solid currentColor;
  border-radius: var(--radius-round);
  font-size: var(--text-s);
  font-weight: 650;
  line-height: 1;
  vertical-align: middle;
}

.contact-mark[data-kind='agent'] {
  border-radius: var(--radius-s);
}
</style>

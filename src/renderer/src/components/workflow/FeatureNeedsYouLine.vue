<script setup lang="ts">
/** „5 Features brauchen dich: …“ im Kopf des Feature Backlogs (Entscheidung 20), mit dem Epic in Klammern. */
import type { NeedsYouEntry } from '../../../../shared/workflow/backlog'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ entries: readonly NeedsYouEntry[] }>()

const t = useMessages()
</script>

<template>
  <p class="needs-line">
    <span class="chip status-needs-you">
      <span class="dot status-dot" aria-hidden="true"></span>
      <span class="status-word">{{ t.workflow.features.epics.needsLine(entries.length) }}</span>
    </span>
    <span class="names">
      <template v-for="(entry, index) in entries" :key="entry.feature.id"
        >{{ index ? ', ' : '' }}{{ entry.feature.title
        }}<template v-if="entry.epic">{{ ' ' }}<span class="in">({{ entry.epic }})</span></template></template
      >
    </span>
  </p>
</template>

<style scoped>
/* Eine ruhige Zeile, keine Sprungziele (Entscheidung 20). */
.needs-line {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 8px;
  margin: 6px 0 0;
  font-size: var(--text-s);
}

.needs-line .chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}

.needs-line .names {
  color: var(--text);
  overflow-wrap: anywhere;
}

.needs-line .in {
  color: var(--muted);
}
</style>

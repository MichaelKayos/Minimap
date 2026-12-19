<script setup lang="ts">
/** Was eine Version ist: Nummer, Meilenstein, „Aktuell“ und Herkunft (M15, Ticket 56). */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { formatWhen } from '../../util/format'
import type { VersionRow } from '../../work-contexts/versions'

const props = defineProps<{ row: VersionRow }>()

const t = useMessages()
const text = computed(() => t.value.workContextVersions)
const origin = computed(() => {
  const words = t.value.workContextConflicts
  const row = props.row
  const who = row.author ?? (row.origin === 'user' ? words.you : words.origins[row.origin])
  return [who, formatWhen(row.created), row.sourceSession].filter(Boolean).join(' · ')
})
</script>

<template>
  <div class="what">
    <strong>{{ text.version(row.revision) }}</strong>
    <span v-if="row.milestone" class="milestone">{{ row.milestone }}</span>
    <span v-if="row.current" class="state">{{ text.current }}</span>
    <span class="origin">{{ origin }}</span>
  </div>
</template>

<style scoped>
.what {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  align-items: baseline;
  min-width: 0;
}

.state,
.origin {
  color: var(--muted);
  font-size: var(--text-s);
}

.milestone {
  padding: 0 6px;
  border: 1px solid var(--line-accent);
  border-radius: var(--radius-round);
  font-size: var(--text-s);
}
</style>

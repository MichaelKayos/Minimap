<script setup lang="ts">
/**
 * Ein Stand in den Wissensquellen einer Session (M15, Ticket 63): verknüpfen oder entfernen, die
 * Version wählen, nachladen, widerrufen und als Wort, wie die Quelle zur Session steht.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextSourcesStore } from '../../stores/work-context-sources'
import { choiceOf, statusLine, versionOptions, versionValue, type SourceRow } from '../../work-contexts/sources'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ row: SourceRow }>()

const t = useMessages()
const words = computed(() => t.value.workContextSources)
const sources = useWorkContextSourcesStore()

function setVersion(event: Event): void {
  const choice = choiceOf((event.target as HTMLSelectElement).value)
  if (choice) void sources.setChoice(props.row.id, choice)
}
</script>

<template>
  <div class="row" :data-linked="!!row.source">
    <div class="head">
      <div>
        <b>{{ row.title }}</b>
        <div class="meta">
          {{ t.workContexts.states[row.state] }} · V{{ row.revision
          }}<template v-if="row.source"> · {{ words.readOnly }}</template>
        </div>
      </div>
      <button
        v-if="row.source"
        type="button"
        class="button quiet small"
        :aria-label="words.remove(row.title)"
        :disabled="sources.busy"
        @click="sources.unlink(row.id)"
      >
        <AppIcon name="close" />
      </button>
      <button v-else type="button" class="button small" :disabled="sources.busy" @click="sources.link(row.id)">
        {{ words.link }}
      </button>
    </div>
    <div v-if="row.source && row.status" class="linked">
      <select
        :aria-label="words.version(row.title)"
        :value="versionValue(row.source)"
        :disabled="sources.busy"
        @change="setVersion"
      >
        <option v-for="option in versionOptions(row, words)" :key="option.value" :value="option.value">
          {{ option.label }}
        </option>
      </select>
      <button type="button" class="button small primary" :disabled="sources.busy" @click="sources.openPreview(row.id)">
        {{ words.load }}
      </button>
      <button
        v-if="row.source.grant === 'live'"
        type="button"
        class="button small"
        :disabled="sources.busy"
        @click="sources.revoke(row.id)"
      >
        {{ words.revoke }}
      </button>
      <small role="status">{{ statusLine(row.status, words) }}</small>
      <small v-if="row.source.withdrawn?.length" class="withdrawn" role="status">{{ words.withdrawn }}</small>
    </div>
  </div>
</template>

<style scoped>
.row {
  display: grid;
  gap: 6px;
  padding: 8px 0;
  border-top: 1px solid var(--line);
}

.meta {
  color: var(--muted);
  font-size: var(--text-s);
}

.head,
.linked {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.head {
  justify-content: space-between;
}

.linked small {
  flex-basis: 100%;
  color: var(--muted);
}
</style>

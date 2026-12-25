<script setup lang="ts">
/** Die nicht erledigten Tickets in „Veröffentlichen …“ (D9): je Ticket Status als Wort und wohin es kommt. */
import { computed } from 'vue'
import type { EntryPath } from '../../../../../shared/brands'
import { useMessages } from '../../../composables/use-i18n'
import type { TicketWord } from '../../../workflow/releases-view'
import ScopeRow from './ScopeRow.vue'
import ScopeTicketState from './ScopeTicketState.vue'
import './framed-list.css'

defineProps<{
  rows: readonly {
    path: EntryPath
    /** `<bereich>/NN`. */
    id: string
    reference: string
    title: string
    state: TicketWord
    /** Die Datei des Ziels; `null`: weglassen. */
    target: string | null
  }[]
  /** Die Releases zur Wahl. */
  targets: readonly { fileName: string; version: string }[]
}>()
const emit = defineEmits<{ choose: [id: string, target: string | null]; chooseAll: [target: string | null] }>()

const t = useMessages()
const words = computed(() => t.value.workflow.releases)
const picked = (event: Event): string | null => (event.target as HTMLSelectElement).value || null
</script>

<template>
  <section class="unfinished" aria-labelledby="publish-unfinished">
    <h2 id="publish-unfinished">{{ words.publish.unfinished(rows.length) }}</h2>
    <div v-if="rows.length > 1" class="all" role="group" :aria-label="words.publish.all">
      <span aria-hidden="true">{{ words.publish.all }}</span>
      <button
        v-for="{ fileName, version } in targets"
        :key="fileName"
        type="button"
        class="button small"
        @click="emit('chooseAll', fileName)"
      >
        {{ words.planning.moveTo(version) }}
      </button>
      <button type="button" class="button small" @click="emit('chooseAll', null)">{{ words.publish.drop }}</button>
    </div>
    <ul class="framed-list">
      <li v-for="row in rows" :key="row.path">
        <ScopeRow :reference="row.reference" :title="row.title">
          <ScopeTicketState :state="row.state" />
          <select
            :value="row.target ?? ''"
            :aria-label="`${row.reference} ${row.title}`"
            @change="emit('choose', row.id, picked($event))"
          >
            <option v-for="{ fileName, version } in targets" :key="fileName" :value="fileName">
              {{ words.planning.moveTo(version) }}
            </option>
            <option value="">{{ words.publish.drop }}</option>
          </select>
        </ScopeRow>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.unfinished {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.all {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>

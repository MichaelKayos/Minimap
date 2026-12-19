<script setup lang="ts">
/**
 * Die Unterschiede eines Abschnitts im Vergleich zweier Fassungen (M15, Ticket 56): je Eintrag beide
 * Texte und, wenn wiederherstellbar, „Eintrag wiederherstellen“. Ein heute privater Abschnitt
 * erscheint nur mit „Privat“, ohne Text (D25, S-37).
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { EntryDifference } from '../../../../shared/work-contexts/history'
import WorkContextComparePair from './WorkContextComparePair.vue'

const props = defineProps<{
  name: string
  hidden: boolean
  entries: readonly EntryDifference[]
  /** Die Beschriftungen der beiden Fassungen. */
  captions: readonly [string, string]
  restorable: boolean
  restoring: boolean
}>()
const emit = defineEmits<{ restore: [entry: EntryDifference] }>()

const t = useMessages()
const text = computed(() => t.value.workContextVersions)
const shown = computed(() => (props.hidden ? [] : props.entries))

function side(caption: string, value: string | null) {
  if (value === null) return { caption, text: text.value.missing, none: true }
  return { caption, text: value === '' ? text.value.empty : value }
}
const sidesOf = (entry: EntryDifference) => [side(props.captions[0], entry.from), side(props.captions[1], entry.to)]
</script>

<template>
  <section class="section">
    <h4>{{ name }}<template v-if="hidden"> · {{ t.workContextStructure.rights.roles.private }}</template></h4>
    <article v-for="entry in shown" :key="entry.id" class="difference" :data-entry-id="entry.id">
      <span class="kind">{{ text.kinds[entry.kind] }}</span>
      <WorkContextComparePair :sides="sidesOf(entry)" />
      <button
        v-if="restorable"
        type="button"
        class="button small restore-entry"
        :disabled="restoring"
        @click="emit('restore', entry)"
      >
        {{ text.restoreEntry }}
      </button>
    </article>
  </section>
</template>

<style scoped>
.section,
.difference {
  display: grid;
  gap: 6px;
}

h4 {
  margin: 0;
  font-size: var(--text-s);
}

.kind {
  color: var(--muted);
  font-size: var(--text-s);
}

.restore-entry {
  justify-self: start;
}
</style>

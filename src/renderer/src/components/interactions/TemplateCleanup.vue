<script setup lang="ts">
/**
 * Die Bereinigungsvorschau einer Vorlage (agent-driven-interactions/23; Q48): was bleibt, was weggeht, und ob
 * eingebetteter Code das Bereinigen verhindert. Nur Anzeige; gespeichert wird im Dialog darüber.
 */
import { computed } from 'vue'
import type { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'

type Preview = Exclude<Awaited<ReturnType<typeof api.interactionLibrary.preview>>, { reason: string }>
defineProps<{ preview: Preview }>()

const t = useMessages()
const words = computed(() => t.value.interactions.library)

const keptText = (part: Preview['kept'][number]): string => {
  if (part.part === 'type') return words.value.keptType(part.type)
  if (part.part === 'field') return words.value.keptField(part.name)
  return words.value.keptPath(part.path)
}
</script>

<template>
  <section class="cleanup" :aria-label="words.cleanup" data-test="cleanup">
    <h3>{{ words.cleanup }}</h3>
    <div class="columns">
      <div>
        <h4>{{ words.kept }}</h4>
        <ul data-test="kept">
          <li v-for="(part, index) in preview.kept" :key="index">{{ keptText(part) }}</li>
        </ul>
      </div>
      <div>
        <h4>{{ words.removed }}</h4>
        <ul data-test="removed">
          <li v-for="part in preview.removed" :key="part.part">
            {{ words.removedParts[part.part] }}
            <span v-if="part.count">{{ words.count(part.count) }}</span>
          </li>
        </ul>
      </div>
    </div>
    <p v-if="preview.blocked" class="problem" role="status" :data-test="`blocked-${preview.blocked}`">
      {{ words.templateBlocks[preview.blocked] }} · {{ words.notCleanable }}
    </p>
  </section>
</template>

<style scoped>
.cleanup {
  display: grid;
  gap: 8px;
}

h3,
h4 {
  margin: 0;
}

.columns {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 12px;
}

.columns ul {
  margin: 4px 0 0;
  padding-inline-start: 18px;
  overflow-wrap: anywhere;
}
</style>

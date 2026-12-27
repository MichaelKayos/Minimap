<script setup lang="ts">
/**
 * Nachladen bestätigen (M15, Ticket 63; D07, D22, D25). Die Vorschau zeigt die heute lesbaren
 * Abschnitte der maßgeblichen Fassung; jeder ist einzeln wählbar und keiner vorausgewählt. Die
 * Bestätigung gibt die Quelle für diese Session frei; übermittelt wird erst mit dem nächsten Auftrag.
 */
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextSourcesStore } from '../../stores/work-context-sources'
import type { SectionKind } from '../../../../shared/work-contexts/templates'
import ModalDialog from '../ui/ModalDialog.vue'

defineProps<{ session: string }>()

const t = useMessages()
const words = computed(() => t.value.workContextSources)
const sources = useWorkContextSourcesStore()
const chosen = ref<string[]>([])
const kinds = computed<Record<string, string>>(
  () => t.value.workContextStructure.kinds satisfies Record<SectionKind, string>
)
const name = (section: { section: string; kind: string; name?: string | undefined }) =>
  section.name ?? kinds.value[section.kind] ?? section.section

function close(): void {
  sources.preview = undefined
}
async function confirm(): Promise<void> {
  if (await sources.confirm(chosen.value)) chosen.value = []
}
</script>

<template>
  <ModalDialog
    v-if="sources.preview"
    class="modal-dialog source-load"
    :busy="sources.busy"
    return-focus
    aria-labelledby="source-load-title"
    @close="close"
  >
    <div class="body">
      <h1 id="source-load-title">{{ words.confirmLoad }}</h1>
      <p class="meta">{{ words.loadFor(sources.preview.title, sources.preview.revision, session) }}</p>
      <p v-if="!sources.preview.sections.length" role="status">{{ words.noSections }}</p>
      <label v-for="section in sources.preview.sections" :key="section.section" class="section">
        <span><input v-model="chosen" type="checkbox" :value="section.section" /> {{ name(section) }}</span>
        <pre>{{ section.entries.join('\n') }}</pre>
      </label>
    </div>
    <div class="actions">
      <button type="button" class="button" @click="close">{{ words.cancel }}</button>
      <button type="button" class="button primary" :disabled="!chosen.length || sources.busy" @click="confirm">
        {{ words.confirm }}
      </button>
    </div>
  </ModalDialog>
</template>

<style scoped>
.source-load {
  width: min(520px, calc(100vw - 24px));
}

.body {
  display: grid;
  gap: 10px;
  max-height: min(70vh, 600px);
  padding: 16px;
  overflow: auto;
}

h1 {
  margin: 0;
  font-size: var(--text-l);
}

.meta {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.section {
  display: grid;
  gap: 4px;
}

pre {
  margin: 0;
  padding: 6px 8px;
  overflow: auto;
  white-space: pre-wrap;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
  font-size: var(--text-s);
}

.actions {
  display: flex;
  gap: 6px;
  justify-content: end;
  padding: 12px 16px;
}
</style>

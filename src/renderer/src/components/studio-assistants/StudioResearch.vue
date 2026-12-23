<script setup lang="ts">
import { computed, nextTick, ref, onMounted, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useResearchPoolStore } from '../../stores/studio-assistants/research-pool'
import ResearchNoteEditor from './ResearchNoteEditor.vue'
import ResearchQuote from './ResearchQuote.vue'
import ResearchAssignments from './ResearchAssignments.vue'
import StudioPersonas from './StudioPersonas.vue'
import { usePersonasStore } from '../../stores/studio-assistants/personas'
import ResearchNoteList from './ResearchNoteList.vue'
import AppIcon from '../ui/AppIcon.vue'

const pool = useResearchPoolStore()
const personas = usePersonasStore()
const showPersonas = ref(false)
const t = useMessages()
const words = computed(() => t.value.studioAssistants.pool)
const back = useTemplateRef('back')

const detail = useTemplateRef('detail')
const content = useTemplateRef('content')

onMounted(() => back.value?.focus())
/** „Zurück“ verwirft, was hier offen ist; nur Wechseln (der Reiter schließt, erweiterungen/31) behält die Notiz. */
const emit = defineEmits<{ back: [] }>()
function leave(): void {
  // Erst `back`: Das Studio schließt den Reiter und setzt den Fokus an seinen Einstieg.
  emit('back')
  pool.close()
}
watch(
  () => pool.selected,
  (note, previous) => {
    if (note && note.id !== previous?.id) detail.value?.focus()
    else if (!note && previous)
      content.value?.querySelector<HTMLElement>(`[data-research-note="${previous.id}"]`)?.focus()
  },
  { flush: 'post' }
)

watch(
  () => pool.notes.length,
  (n, old) => {
    if (n && !old && !personas.pending && !showPersonas.value) void personas.load()
  },
  { immediate: true }
)

function openNotes(id: string, create: boolean) {
  showPersonas.value = false
  pool.filter = id
  pool.selected = undefined
  if (create) start()
}
function start(): void {
  pool.draft = { kind: 'interview', source: '', text: '' }
  if (pool.filter !== 'all' && pool.filter !== 'unassigned') pool.draft.personaId = pool.filter
}

async function cancel(): Promise<void> {
  pool.draft = undefined
  if (pool.error) await pool.show()
  await nextTick()
  content.value?.querySelector<HTMLElement>('[data-research-new]')?.focus()
}
</script>

<template>
  <section class="research" :aria-label="words.heading">
    <header>
      <button
        ref="back"
        class="icon-button"
        type="button"
        :disabled="(!!pool.draft && pool.pending) || (showPersonas && personas.pending)"
        :aria-label="words.back"
        :title="words.back"
        data-research-back
        @click="leave"
      >
        <AppIcon name="back" />
      </button>
      <h3>{{ showPersonas ? t.studioAssistants.personas.heading : words.heading }}</h3>
      <button
        v-if="!pool.draft"
        class="button"
        type="button"
        data-persona-open
        :disabled="showPersonas && personas.pending"
        @click="showPersonas = !showPersonas"
      >
        {{ showPersonas ? words.heading : t.studioAssistants.personas.heading }}
      </button>
    </header>
    <div ref="content" class="content">
      <StudioPersonas v-if="showPersonas" @notes="openNotes" />
      <ResearchNoteEditor v-else-if="pool.draft" @cancel="cancel" />
      <article v-else-if="pool.selected" :data-research-detail="pool.selected.id">
        <button
          ref="detail"
          class="text-button"
          type="button"
          data-research-list
          :disabled="pool.pending"
          @click="pool.selected = undefined"
        >
          {{ words.list }}
        </button>
        <span class="quiet">{{ words.kinds[pool.selected.kind] }}</span>
        <h4>{{ pool.selected.source }}</h4>
        <ResearchQuote :key="pool.selected.id" :note="pool.selected" />
        <small class="quiet">{{ words.identifier }} {{ pool.selected.id }}</small>
        <ResearchAssignments :ids="pool.selected.personaIds ?? []" />
      </article>
      <ResearchNoteList v-else @start="start" />
    </div>
  </section>
</template>

<style scoped>
.research {
  font-size: var(--text-m);
}
header {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  padding: 0 12px 6px;
}
h3,
h4,
p {
  margin: 0;
  font-size: inherit;
}
.content,
article {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}
.content {
  padding: 8px 16px 16px;
  overflow: auto;
  overflow-wrap: anywhere;
  line-height: 1.45;
}
article {
  gap: 4px;
}
.quiet {
  font-size: var(--text-s);
  color: var(--muted);
}
.text-button {
  justify-self: start;
  margin-bottom: 12px;
}
article h4 {
  user-select: text;
  white-space: pre-wrap;
}
article small {
  border-top: 1px solid var(--line);
  padding-top: 8px;
  user-select: text;
}
</style>

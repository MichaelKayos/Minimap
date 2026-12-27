<script setup lang="ts">
/**
 * Die Spalte „Rückmeldungen (n)“ (design-studio/15, Q11, N6, Clickdummy C10):
 * Filter Seite/Prototyp, Offen/Erledigt und Suche, die Liste mit Häkchen für
 * den Auftrag, Dateien, die ausfallen, mit „Im Editor öffnen“, und der Editor,
 * solange ein Entwurf offen ist. In der rechten Leiste (`inSidebar`) ohne Kopf:
 * Dort trägt der Reiter die Zahl.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useStudioNotesStore } from '../../stores/studio-notes'
import { useStudioHandoffsStore } from '../../stores/studio-handoffs'
import AppIcon from '../ui/AppIcon.vue'
import StudioHandoffPreview from './StudioHandoffPreview.vue'
import StudioHandoffStrip from './StudioHandoffStrip.vue'
import StudioNoteEditor from './StudioNoteEditor.vue'
import StudioNoteProblems from './StudioNoteProblems.vue'
import StudioNoteRow from './StudioNoteRow.vue'
import StudioNotesFilter from './StudioNotesFilter.vue'

const props = withDefaults(defineProps<{ inSidebar?: boolean }>(), { inSidebar: false })
const store = useStudioNotesStore()
const handoffs = useStudioHandoffsStore()
const t = useMessages()

const words = computed(() => t.value.studio.notes)
/**
 * Das Wort neben dem Status (N4, N11): an „Zur Prüfung“ die Prüfung oder
 * „Keine Agentennotiz“, an „Zugewiesen“ ein unterbrochener oder unbekannter Lauf.
 */
function resultWord(note: (typeof store.visible)[number]): string | undefined {
  if (note.kind !== 'editable') return undefined
  const words = t.value.studio.handoff
  if (note.review === 'in-review') {
    const result = handoffs.results.get(note.id)
    if (!result) return undefined
    if (!result.agent) return words.noAgentNote
    return result.checkedInTab ? words.checked.tab : words.checked.none
  }
  const outcome = note.review === 'open' && handoffs.assigned.has(note.id) ? handoffs.outcomes.get(note.id) : undefined
  return outcome && words.outcome[outcome]
}

/** Eine Zeile je Rückmeldung; eine Datei ohne lesbare ID bekommt keine Nummer und kein Häkchen. */
const rows = computed(() =>
  store.visible.map((note) => {
    const id = note.id ?? ''
    return {
      key: note.id ?? note.file,
      id,
      note,
      no: store.numbers.get(id) ?? '–',
      checked: store.checked.includes(id),
      saved: store.saved === id,
      current: store.current === id,
      replaced: store.replaced.has(id),
      assigned: handoffs.assigned.has(id),
      resultWord: resultWord(note)
    }
  })
)
const filtered = computed(() => store.filter.query.trim() !== '' || store.filter.status !== 'active')
</script>

<template>
  <section class="notes-column" :class="{ 'in-sidebar': props.inSidebar }" :aria-label="words.heading(store.count)">
    <div v-if="!props.inSidebar" class="column-head">
      <h2>{{ words.heading(store.count) }}</h2>
      <button
        type="button"
        class="icon-button"
        :aria-label="words.close"
        :title="words.close"
        @click="store.columnClosed = true"
      >
        <AppIcon name="close" />
      </button>
    </div>
    <StudioNoteEditor v-if="store.draftNote" :key="store.draftNote.id" />
    <template v-else>
      <StudioHandoffStrip />
      <StudioHandoffPreview />
      <StudioNotesFilter />
      <StudioNoteProblems />
      <ul v-if="rows.length" class="note-list">
        <StudioNoteRow
          v-for="row in rows"
          :key="row.key"
          :note="row.note"
          :no="row.no"
          :checked="row.checked"
          :current="row.current"
          :saved="row.saved"
          :replaced="row.replaced"
          :assigned="row.assigned"
          :result-word="row.resultWord"
          @open="store.edit(row.id)"
          @toggle="store.toggle(row.id)"
          @restore-mine="store.restoreMine(row.id)"
        />
      </ul>
      <div v-else class="empty">{{ filtered ? words.noMatch : words.empty }}</div>
      <div class="foot">
        <span class="selected" aria-live="polite">{{ words.selected(store.selection.length) }}</span>
        <button
          v-if="!handoffs.preview"
          type="button"
          class="button"
          :disabled="!handoffs.canCreate"
          data-handoff-create
          @click="handoffs.open()"
        >
          {{ t.studio.handoff.create }}
        </button>
      </div>
    </template>
  </section>
</template>

<style scoped>
.notes-column {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  height: 100%;
  background: var(--sidebar);
  border-left: 1px solid var(--line);
}

.notes-column.in-sidebar {
  flex: 1;
  border-left: 0;
}

.column-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
}

.column-head h2 {
  margin: 0;
  font-size: var(--text-base);
}

.note-list {
  flex: 1;
  min-height: 0;
  margin: 0;
  padding: 0 8px 8px;
  overflow: auto;
  list-style: none;
}

.empty {
  display: grid;
  flex: 1;
  place-items: center;
  padding: 24px;
  color: var(--muted);
  font-size: var(--text-m);
  text-align: center;
}

.foot {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-top: 1px solid var(--line);
}

.selected {
  flex: 1;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>

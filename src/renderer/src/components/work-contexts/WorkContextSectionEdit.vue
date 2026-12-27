<script setup lang="ts">
/**
 * Ein Abschnitt des Editors zum Bearbeiten (M15, Ticket 53): je Eintrag ein Textfeld mit
 * Entfernen, darunter „Eintrag hinzufügen“. Jede Eingabe geht in den Entwurf
 * (`work-context-drafts.ts`); ein geänderter Eintrag trägt einen Strich am Rand.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useEntryOrigin } from '../../composables/use-entry-origin'
import { useWorkContextDraftsStore } from '../../stores/work-context-drafts'
import type { EditorSection } from '../../work-contexts/editor'
import { ENTRY_LIMITS } from '../../../../shared/work-contexts/entries'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ id: string; revision: number; section: EditorSection; name: string }>()

const t = useMessages()
const drafts = useWorkContextDraftsStore()
const text = computed(() => t.value.workContexts.editor)
const words = computed(() => t.value.workContextStructure.structure)
const originLabel = useEntryOrigin(() => props.id)

function edit(entry: string, event: Event): void {
  const value = (event.target as HTMLTextAreaElement).value
  drafts.change(props.id, props.revision, { kind: 'edit', id: entry, text: value })
}
function remove(entry: string): void {
  drafts.change(props.id, props.revision, { kind: 'remove', id: entry })
}
function add(): void {
  const entry = { id: crypto.randomUUID(), section: props.section.key, text: '' }
  drafts.change(props.id, props.revision, { kind: 'add', entry })
}
/** Das Feld nennt die Herkunft als Beschreibung, wenn es eine gibt. */
const describedBy = (entry: string): string | undefined => (originLabel(entry) ? `origin-${entry}` : undefined)
</script>

<template>
  <p v-if="!section.entries.length" class="notice">{{ words.noEntry }}</p>
  <div v-for="(entry, index) in section.entries" :key="entry.id" class="entry" :class="{ changed: entry.changed }">
    <small v-if="originLabel(entry.id)" :id="`origin-${entry.id}`" class="origin">{{ originLabel(entry.id) }}</small>
    <textarea
      :value="entry.text"
      rows="3"
      :maxlength="ENTRY_LIMITS.text"
      :aria-label="text.entry(name, index + 1)"
      :aria-describedby="describedBy(entry.id)"
      @input="edit(entry.id, $event)"
    />
    <button
      type="button"
      class="icon-button square"
      :aria-label="text.removeEntry"
      :title="text.removeEntry"
      @click="remove(entry.id)"
    >
      <AppIcon name="close" />
    </button>
  </div>
  <button type="button" class="button small add" :aria-label="words.addEntry(name)" @click="add">
    {{ text.addEntry }}
  </button>
</template>

<style scoped>
.notice {
  margin: 0;
}

.entry {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: flex-start;
}

/* Herkunft der heutigen Fassung: eine eigene Zeile über dem Text. */
.origin {
  flex-basis: 100%;
  color: var(--muted);
  font-size: var(--text-s);
}

.entry textarea {
  flex: 1;
  min-width: 0;
  resize: vertical;
}

/* Im Entwurf geändert: ein Strich am Rand, das Wort steht oben im Zustand. */
.entry.changed textarea {
  border-inline-start: 3px solid var(--line-accent);
}

.add {
  justify-self: start;
}
</style>

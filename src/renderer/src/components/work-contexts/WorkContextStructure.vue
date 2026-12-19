<script setup lang="ts">
/**
 * Die Struktur eines Arbeitsstands (M15, Ticket 54; Clickdummy „Struktur anpassen“): je Abschnitt
 * Name, Reihenfolge und Sichtbarkeit, dazu eigene Abschnitte. Nichts davon ändert Inhalt, Art oder
 * Rechte; ein leerer Name nimmt wieder den der Art. Neue eigene Abschnitte beginnen privat.
 */
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextStructureStore } from '../../stores/work-context-structure'
import { allSections, sectionName } from '../../work-contexts/sections'
import { SECTION_LIMITS, type SectionLayout } from '../../../../shared/work-contexts/structure'

const props = defineProps<{ id: string; keys: string[] }>()

const t = useMessages()
const structure = useWorkContextStructureStore()
const words = computed(() => t.value.workContextStructure)
const sections = computed(() => allSections(structure.layouts[props.id] ?? [], props.keys))
const nameOf = (item: SectionLayout) =>
  sectionName(item, { ...t.value.workContexts.editor.sections, ...words.value.kinds })
/** Erst mit gelesener Struktur; sonst gäbe es nur Vorgaben statt der gespeicherten Werte. */
const loaded = computed(() => !!structure.layouts[props.id])
const draftName = ref('')

function rename(item: SectionLayout, event: Event): void {
  const value = (event.target as HTMLInputElement).value.trim()
  const kinds: Record<string, string | undefined> = words.value.kinds
  const name = value && value !== kinds[item.kind] ? value : undefined
  if (name !== item.name) void structure.patch(props.id, item, { name })
}
async function add(): Promise<void> {
  const name = draftName.value.trim()
  if (name && (await structure.addSection(props.id, name))) draftName.value = ''
}
</script>

<template>
  <ol v-if="loaded" class="structure">
    <li v-for="(item, index) in sections" :key="item.section" :class="{ hidden: item.hidden }">
      <input
        type="text"
        :value="nameOf(item)"
        :maxlength="SECTION_LIMITS.name"
        :aria-label="words.structure.name(nameOf(item))"
        @change="rename(item, $event)"
      />
      <small>{{ item.hidden ? words.structure.hidden : words.structure.shown }}</small>
      <small v-if="item.kind === 'custom'">{{ words.structure.own }}</small>
      <button
        type="button"
        class="button small"
        :aria-label="words.structure.up(nameOf(item))"
        :disabled="index === 0"
        @click="structure.move(id, item.section, index - 1)"
      >
        ↑
      </button>
      <button
        type="button"
        class="button small"
        :aria-label="words.structure.down(nameOf(item))"
        :disabled="index === sections.length - 1"
        @click="structure.move(id, item.section, index + 1)"
      >
        ↓
      </button>
      <button type="button" class="button small" @click="structure.patch(id, item, { hidden: !item.hidden })">
        {{ item.hidden ? words.structure.show : words.structure.hide }}
      </button>
    </li>
  </ol>
  <form v-if="loaded" class="add-section" @submit.prevent="add">
    <input
      v-model="draftName"
      type="text"
      :aria-label="words.structure.newSection"
      :placeholder="words.structure.newSection"
      :maxlength="SECTION_LIMITS.name"
    />
    <button type="submit" class="button" :disabled="!draftName.trim()">{{ words.structure.addSection }}</button>
  </form>
</template>

<style scoped>
.structure {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.structure li {
  display: flex;
  gap: 6px;
  align-items: center;
}

.structure input {
  flex: 1;
  min-width: 0;
}

.structure small {
  color: var(--muted);
  font-size: var(--text-s);
}

.structure li.hidden input {
  color: var(--muted);
}

.add-section {
  display: flex;
  gap: 6px;
}

.add-section input {
  flex: 1;
  min-width: 0;
}
</style>

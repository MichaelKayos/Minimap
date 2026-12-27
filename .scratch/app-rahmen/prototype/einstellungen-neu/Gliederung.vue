<script setup lang="ts">
/**
 * Die Gliederung der Seite Einstellungen in der Seitenleiste (app-rahmen/83, Entscheidungen 3 und 7): oben das
 * Filterfeld, darunter die Gruppen; die Gruppe des gezeigten Abschnitts klappt ihre Unterpunkte auf. Mit Eingabe stehen
 * statt der Gruppen die Treffer da, je mit ihrem Abschnitt. Jeder Eintrag ist ein eigener Tab-Stopp. Enter öffnet den
 * ersten Treffer, die Pfeiltasten gehen durch die Treffer; nach der Wahl ist der Filter leer (Critique Runde 2, F7).
 * `filterOnly` zeigt nur Feld und Treffer: Ohne Gliederung steht so der Filter über dem Auswahlfeld der Seite.
 */
import { computed, nextTick, useTemplateRef } from 'vue'
import type { SettingEntry } from './abschnitte'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { GROUPS, groupIds, hasChildren, matches, sectionTitle, useSettingsDraft, type GroupId } from './abschnitte'
import { settingEntries } from './eintraege'
import { words } from './texte'

const t = useMessages()
const w = computed(() => words())
defineProps<{ filterOnly?: boolean }>()
const draft = useSettingsDraft()
const field = useTemplateRef<HTMLInputElement>('field')

const hits = computed(() => matches(settingEntries(t.value, w.value), w.value, draft.query.value))
const filtering = computed(() => draft.query.value.trim() !== '')

function openGroup(group: GroupId): void {
  draft.open(GROUPS[group][0])
}

function pick(hit: SettingEntry): void {
  draft.query.value = ''
  draft.open(hit.section, hit.setting)
}

/** Enter wählt den ersten Treffer; Pfeil runter springt in die Treffer. */
function first(event: KeyboardEvent): void {
  const hit = hits.value[0]
  if (!hit) return
  event.preventDefault()
  pick(hit)
}
function down(event: KeyboardEvent): void {
  const list = (event.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLButtonElement>('button.hit')
  if (!list?.length) return
  event.preventDefault()
  list[0]?.focus()
}
/** In den Treffern: Pfeile wandern, oben geht es zurück ins Feld. */
function move(event: KeyboardEvent, index: number): void {
  const list = [...((event.currentTarget as HTMLElement).closest('ul')?.querySelectorAll<HTMLButtonElement>('button.hit') ?? [])]
  const next = index + (event.key === 'ArrowDown' ? 1 : -1)
  event.preventDefault()
  if (next < 0) return field.value?.focus()
  list[Math.min(next, list.length - 1)]?.focus()
}

/** Esc leert erst den Filter. */
function clear(event: KeyboardEvent): void {
  if (!draft.query.value) return
  event.stopPropagation()
  draft.query.value = ''
}

defineExpose({
  async focusFilter(): Promise<void> {
    await nextTick()
    field.value?.focus()
  }
})
</script>

<template>
  <nav class="settings-outline" :class="{ 'filter-only': filterOnly }" :aria-label="t.sidebar.ribbon.settings">
    <input
      ref="field"
      v-model="draft.query.value"
      type="search"
      :placeholder="w.filter"
      :aria-label="w.filter"
      @keydown.escape="clear"
      @keydown.enter="first"
      @keydown.down="down"
    />
    <template v-if="filtering">
      <ul v-if="hits.length">
        <li v-for="(hit, index) in hits" :key="`${hit.section}-${hit.setting}-${hit.label}`">
          <button
            type="button"
            class="hit"
            @click="pick(hit)"
            @keydown.down="move($event, index)"
            @keydown.up="move($event, index)"
          >
            <span>{{ hit.label }}</span>
            <span class="hit-section">{{ sectionTitle(w, hit.section) }}</span>
          </button>
        </li>
      </ul>
      <p v-else class="no-hits" role="status">{{ w.noHits }}</p>
    </template>
    <ul v-else-if="!filterOnly">
      <li v-for="group in groupIds" :key="group">
        <button
          type="button"
          :data-group="group"
          :class="{ open: draft.group.value === group && hasChildren(group) }"
          :aria-current="draft.group.value === group && !hasChildren(group) ? 'page' : undefined"
          :aria-expanded="hasChildren(group) ? draft.group.value === group : undefined"
          @click="openGroup(group)"
        >
          {{ w.groups[group] }}
        </button>
        <ul v-if="hasChildren(group) && draft.group.value === group">
          <li v-for="section in GROUPS[group]" :key="section">
            <button
              type="button"
              :data-section="section"
              :aria-current="draft.section.value === section ? 'page' : undefined"
              @click="draft.open(section)"
            >
              {{ w.sections[section] }}
            </button>
          </li>
        </ul>
      </li>
    </ul>
  </nav>
</template>

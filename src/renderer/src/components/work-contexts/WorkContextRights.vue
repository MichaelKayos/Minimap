<script setup lang="ts">
/**
 * Rechte eines Arbeitsstands (M15, Ticket 54; Clickdummy Weg 05): je Abschnitt Agentenzugriff,
 * Bestätigung, Grundkontext und Markdown-Export getrennt, darunter die Freigaben. Jedes Element
 * ändert nur sein eigenes Feld: „Bearbeiten“ lässt die Bestätigung stehen (D21), „Privat“ sperrt
 * Grundkontext und Export, ohne die gespeicherten Häkchen zu löschen.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextStructureStore } from '../../stores/work-context-structure'
import { allSections, rightControls, rightOf, sectionName } from '../../work-contexts/sections'
import type { SectionRight } from '../../../../shared/work-contexts/access'
import type { SectionLayout } from '../../../../shared/work-contexts/structure'
import WorkContextGrants from './WorkContextGrants.vue'
import WorkContextMcp from './WorkContextMcp.vue'

const props = defineProps<{ id: string; keys: string[] }>()

const t = useMessages()
const structure = useWorkContextStructureStore()
const words = computed(() => t.value.workContextStructure)
/** Erst mit gelesenen Rechten und gelesener Struktur: Vorgaben würden gespeicherte Häkchen überschreiben. */
const loaded = computed(() => !!structure.access[props.id] && !!structure.layouts[props.id])
const ROLES: SectionRight['role'][] = ['private', 'read', 'suggest', 'edit']

const rows = computed(() => {
  const rights = structure.access[props.id]?.sections ?? []
  return allSections(structure.layouts[props.id] ?? [], props.keys).map((item) => ({
    item,
    name: sectionName(item, { ...t.value.workContexts.editor.sections, ...words.value.kinds }),
    controls: rightControls(rightOf(rights, item.section), item)
  }))
})

const checked = (event: Event): boolean => (event.target as HTMLInputElement).checked
function role(section: string, event: Event): void {
  void structure.setRole(props.id, section, (event.target as HTMLSelectElement).value as SectionRight['role'])
}
function base(item: SectionLayout, event: Event): void {
  void structure.patch(props.id, item, { base: checked(event) })
}
</script>

<template>
  <section v-if="loaded" class="rights">
    <h2>{{ words.rights.sections }}</h2>
    <div v-for="row in rows" :key="row.item.section" class="right">
      <b>{{ row.name }}</b>
      <select
        :value="row.controls.role"
        :aria-label="words.rights.role(row.name)"
        @change="role(row.item.section, $event)"
      >
        <option v-for="value in ROLES" :key="value" :value="value">{{ words.rights.roles[value] }}</option>
      </select>
      <div class="ticks">
        <label>
          <input
            type="checkbox"
            :checked="row.controls.confirm.checked"
            :disabled="row.controls.confirm.disabled"
            @change="structure.setTick(id, row.item.section, 'confirm', checked($event))"
          />
          {{ words.rights.confirm }}
        </label>
        <label>
          <input
            type="checkbox"
            :checked="row.controls.base.checked"
            :disabled="row.controls.base.disabled"
            @change="base(row.item, $event)"
          />
          {{ words.rights.base }}
        </label>
        <label>
          <input
            type="checkbox"
            :checked="row.controls.export.checked"
            :disabled="row.controls.export.disabled"
            @change="structure.setTick(id, row.item.section, 'export', checked($event))"
          />
          {{ words.rights.export }}
        </label>
      </div>
    </div>
  </section>
  <WorkContextGrants v-if="loaded" :id="id" />
  <WorkContextMcp v-if="loaded" :id="id" />
</template>

<style scoped>
.rights {
  display: grid;
  gap: 8px;
}

.rights h2 {
  margin: 0;
  font-size: var(--text-l);
}

/* Je Abschnitt Name und Rolle in einer Zeile, darunter die drei Häkchen beisammen (Clickdummy `rights`). */
.right {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 6px 14px;
  align-items: center;
  padding-block: 6px;
  border-bottom: 1px solid var(--line);
}

.right b {
  min-width: 0;
  overflow-wrap: anywhere;
}

.ticks {
  display: flex;
  flex-wrap: wrap;
  grid-column: 1 / -1;
  gap: 6px 14px;
}

.right label {
  display: flex;
  gap: 4px;
  align-items: center;
}
</style>

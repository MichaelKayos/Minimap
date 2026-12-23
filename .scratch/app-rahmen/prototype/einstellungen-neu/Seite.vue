<script setup lang="ts">
/**
 * Die neue Seite Einstellungen (app-rahmen/83, Entscheidungen 2, 3 und 8): genau ein Abschnitt, sein Name als `h1`, bei
 * Unterpunkten mit der Gruppe davor. Gilt der ganze Abschnitt nur für den geöffneten Ordner, steht das einmal im Kopf.
 * Ist die Gliederung nicht zu sehen (Seitenleiste zu, schmales Fenster), wählt ein Auswahlfeld den Abschnitt. Springt
 * ein Treffer des Filters zu einer Zeile, rollt die Seite zu ihr und markiert sie kurz.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch, type Component } from 'vue'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import AbschnittErweiterungen from './AbschnittErweiterungen.vue'
import {
  GROUPS,
  folderSections,
  groupIds,
  groupOf,
  hasChildren,
  sectionTitle,
  useSettingsDraft,
  type SectionId
} from './abschnitte'
import { words } from './texte'
import AbschnittAllgemein from './AbschnittAllgemein.vue'
import AbschnittAnbieter from './AbschnittAnbieter.vue'
import AbschnittAutopilot from './AbschnittAutopilot.vue'
import AbschnittDokumente from './AbschnittDokumente.vue'
import AbschnittVerbindungen from './AbschnittVerbindungen.vue'
import AbschnittWorkflow from './AbschnittWorkflow.vue'
import Gliederung from './Gliederung.vue'
import AbschnittVorlagen from './AbschnittVorlagen.vue'

const AbschnittInbox = import.meta.glob<Component>('./AbschnittInbox.vue', { eager: true, import: 'default' })[
  './AbschnittInbox.vue'
]
const w = computed(() => words())
const draft = useSettingsDraft()
const environment = useEnvironmentStore()
const page = useTemplateRef<HTMLElement>('page')
const heading = useTemplateRef<HTMLElement>('heading')

const views: Partial<Record<SectionId, Component>> = {
  general: AbschnittAllgemein,
  documents: AbschnittDokumente,
  providers: AbschnittAnbieter,
  connections: AbschnittVerbindungen,
  autopilot: AbschnittAutopilot,
  workflow: AbschnittWorkflow,
  'workflow-templates': AbschnittVorlagen,
  extensions: AbschnittErweiterungen
}
const view = computed(() => views[draft.section.value])
const parent = computed(() => {
  const group = groupOf(draft.section.value)
  return hasChildren(group) ? w.value.groups[group] : ''
})
const scope = computed(() =>
  folderSections.has(draft.section.value) ? `${w.value.folderScope} · ${environment.environment?.name ?? ''}` : ''
)

/** Ob die Gliederung in der Seitenleiste zu sehen ist; sonst übernimmt das Auswahlfeld. */
const outline = ref(true)
let observer: ResizeObserver | undefined
function watchOutline(): void {
  const panel = document.getElementById('sidebar-panel-settings')
  observer?.disconnect()
  if (!panel) return void (outline.value = false)
  observer = new ResizeObserver(() => (outline.value = panel.getClientRects().length > 0 && panel.offsetWidth > 40))
  observer.observe(panel)
  observer.observe(document.body)
}
onMounted(watchOutline)
onBeforeUnmount(() => observer?.disconnect())

/** Neuer Abschnitt: nach oben, Fokus auf den Titel; mit Ziel zur Zeile. */
watch(
  () => [draft.section.value, draft.target.value] as const,
  async ([, setting]) => {
    await nextTick()
    page.value?.scrollTo({ top: 0 })
    if (!setting) return heading.value?.focus({ preventScroll: true })
    for (let tries = 0; tries < 40; tries++) {
      const row = page.value?.querySelector<HTMLElement>(`[data-setting="${setting}"]`)
      if (row) {
        row.scrollIntoView({ block: 'center' })
        row.setAttribute('data-flash', '')
        row.querySelector<HTMLElement>('input, select, button')?.focus({ preventScroll: true })
        setTimeout(() => row.removeAttribute('data-flash'), 1200)
        return
      }
      await new Promise((resolve) => setTimeout(resolve, 25))
    }
  }
)
</script>

<template>
  <div
    ref="page"
    class="settings-draft"
    :data-outline="outline ? 'shown' : 'hidden'"
    :data-section="draft.section.value"
  >
    <div class="settings-draft-inner">
      <Gliederung v-if="!outline" filter-only class="settings-draft-filter" />
      <select v-model="draft.section.value" class="settings-draft-pick" :aria-label="w.section">
        <template v-for="group in groupIds" :key="group">
          <optgroup v-if="hasChildren(group)" :label="w.groups[group]">
            <option v-for="section in GROUPS[group]" :key="section" :value="section">
              {{ w.groups[group] }} › {{ w.sections[section] }}
            </option>
          </optgroup>
          <option v-else :value="GROUPS[group][0]">{{ w.groups[group] }}</option>
        </template>
      </select>
      <header class="settings-draft-head">
        <h1 ref="heading" tabindex="-1">
          <span v-if="parent" class="parent">{{ parent }}</span>
          {{ sectionTitle(w, draft.section.value) }}
        </h1>
        <span v-if="scope" class="scope">{{ scope }}</span>
      </header>
      <component :is="view" v-if="view" :key="draft.section.value" />
      <AbschnittInbox v-else-if="AbschnittInbox" :key="`inbox-${draft.section.value}`" :section="draft.section.value" />
    </div>
  </div>
</template>

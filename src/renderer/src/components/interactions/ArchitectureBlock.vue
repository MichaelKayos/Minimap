<script setup lang="ts">
/**
 * Der Baustein `architecture` im App-Rahmen (agent-driven-interactions/50, Q89): die Sichten eines C4-Modells als
 * Diagramm oder Text, mit Navigation durch die Ebenen, Auswahl, Zoom, Legende und Belegen. Sicht, Verlauf, Auswahl
 * und Zoom liegen nur hier (`c4-navigation.ts`), getrennt vom Modell; nichts davon geht an den Hauptprozess, denn
 * Betrachten ist keine Antwort. Nur die gezeigte Sicht steht für den Export bereit (I14). Darum nimmt der Baustein kein `locked`: Auch ein Bericht bleibt navigierbar.
 *
 * Bearbeiten (Ticket 51) wirkt auf einen Vorschlag gegen die gezeigte Fassung (`use-c4-proposal.ts`); solange der
 * Editor offen ist, zeigt der Baustein die Kandidatenfassung. Nur eine veröffentlichte Seite, die kein anderes Fenster zeigt.
 *
 * Ticket 52: Erreichbarkeit des gewählten Elements laut Modell und die Prüfung mit Auftrag an die Session (`C4Review`).
 */
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { resolveC4View } from '../../../../shared/interactions/c4/resolve'
import { useC4Proposal } from '../../composables/use-c4-proposal'
import { useMessages } from '../../composables/use-i18n'
import { useInteractionExportStore } from '../../stores/interaction-export'
import { layoutC4View } from '../../../../shared/interactions/c4/layout'
import {
  backView,
  childViewOf,
  openView,
  parentViewsOf,
  selectElement,
  startView,
  zoomBy,
  type C4Navigation
} from '../../interactions/c4-navigation'
import { textAlternativeOf } from '../../interactions/c4-text'
import C4Details from './C4Details.vue'
import C4Diagram from './C4Diagram.vue'
import C4Editor from './C4Editor.vue'
import C4Legend from './C4Legend.vue'
import C4Reach from './C4Reach.vue'
import C4Review from './C4Review.vue'
import C4TextView from './C4TextView.vue'
import C4Toolbar from './C4Toolbar.vue'

// `QuickBlock` reicht `locked` an jeden Baustein; hier gilt es nicht und soll nicht als Attribut am Wurzelelement landen.
defineOptions({ inheritAttrs: false })
const props = defineProps<{ item: FrameItem }>()

const messages = useMessages()
const t = computed(() => messages.value.interactions.architecture)
const root = useTemplateRef<HTMLElement>('root')

const editing = useC4Proposal(() => props.item)
// Bearbeitbar, solange die Seite veröffentlicht ist und hier gezeigt (in einem anderen Fenster gesperrt).
const editable = computed(() => props.item.state === 'published' && props.item.shownHere !== false)
const model = computed(() => (editing.editing.value && editing.state.value?.model) || props.item.architecture)
const nav = ref<C4Navigation | undefined>(model.value && startView(model.value))
// Eine Änderung entfernt die gezeigte Sicht: zurück zur Ausgangssicht des Kandidaten.
watch(model, (next) => {
  if (next && nav.value && !next.views.some((view) => view.id === nav.value?.viewId)) nav.value = startView(next)
})
// I14: Der Export nimmt die gezeigte Sicht der gezeigten Fassung; während der Editor offen ist, die Ausgangssicht.
const exporting = useInteractionExportStore()
watch(
  () => [props.item.interactionId, editing.editing.value ? undefined : nav.value?.viewId] as const,
  ([id, viewId]) => exporting.showView(id, viewId),
  { immediate: true }
)
const display = ref<'diagram' | 'text'>('diagram')
// Geprüft wird die gezeigte Fassung, nie die Kandidatenfassung des Editors (Ticket 52).
const reviewed = computed(() => (editing.editing.value ? undefined : props.item.architecture))

// Eine neue Fassung bringt ein neues Modell: Die Navigation beginnt wieder an der Ausgangssicht.
watch(
  () => [props.item.interactionId, props.item.version] as const,
  () => {
    nav.value = model.value && startView(model.value)
  }
)

const shown = computed(() => model.value && nav.value && resolveC4View(model.value, nav.value.viewId))
const layout = computed(() => model.value && shown.value && layoutC4View(model.value, shown.value))
const text = computed(() => model.value && shown.value && textAlternativeOf(model.value, shown.value))
const selected = computed(() => shown.value?.elements.find((item) => item.element.id === nav.value?.selectedId))
const lower = computed(() => {
  const id = nav.value?.selectedId
  return model.value && shown.value && id !== undefined ? childViewOf(model.value, shown.value, id) : undefined
})
const upper = computed(() => (model.value && shown.value ? parentViewsOf(model.value, shown.value) : []))
const previous = computed(() => {
  const id = nav.value?.visits.at(-1)?.viewId
  return id === undefined ? undefined : model.value?.views.find((view) => view.id === id)
})

/** Nach einem Wechsel der Sicht: Fokus auf die gewählte Stelle, sonst auf den Titel der Sicht. */
async function focusView(): Promise<void> {
  await nextTick()
  const id = nav.value?.selectedId
  const target =
    (id !== undefined && root.value?.querySelector<HTMLElement>(`[data-c4-element="${CSS.escape(id)}"]`)) ||
    root.value?.querySelector<HTMLElement>('[data-test="c4-title"]')
  target?.focus()
}

function go(viewId: string): void {
  if (!nav.value) return
  nav.value = openView(nav.value, viewId)
  void focusView()
}

function back(): void {
  if (!nav.value) return
  nav.value = backView(nav.value)
  void focusView()
}

function select(elementId: string): void {
  if (nav.value) nav.value = selectElement(nav.value, nav.value.selectedId === elementId ? undefined : elementId)
}

function zoom(direction: -1 | 0 | 1): void {
  if (nav.value) nav.value = zoomBy(nav.value, direction)
}
</script>

<template>
  <section v-if="model && nav && shown" ref="root" class="architecture-block" data-test="block-architecture">
    <C4Toolbar
      :model="model"
      :nav="nav"
      :display="display"
      :previous="previous"
      :upper="upper"
      @go="go"
      @back="back"
      @zoom="zoom"
      @display="display = $event"
    />
    <h3 class="view-title" tabindex="-1" data-test="c4-title">
      <span class="view-kind">{{ t.viewKind[shown.view.kind] }}</span>
      {{ shown.view.title }}
      <span v-if="shown.view.environment" class="view-kind">{{ t.environment(shown.view.environment) }}</span>
    </h3>
    <C4Diagram
      v-if="display === 'diagram' && layout"
      :model="model"
      :shown="shown"
      :layout="layout"
      :zoom="nav.zoom"
      :selected-id="nav.selectedId"
      @select="select"
    />
    <C4TextView v-else-if="text" :text="text" :view="shown.view" :selected-id="nav.selectedId" @select="select" />
    <C4Details
      v-if="selected && model"
      :model="model"
      :selected="selected"
      :links="text?.links ?? []"
      :lower="lower"
      @go="go"
    />
    <C4Reach :model="model" :element-id="nav.selectedId" />
    <C4Legend :shown="shown" />
    <C4Review :item="item" :model="reviewed" :view-id="nav.viewId" />
    <C4Editor v-if="editable" :editing="editing" :view-id="nav.viewId" :selected-id="nav.selectedId" />
  </section>
</template>

<style scoped>
.architecture-block {
  display: grid;
  gap: 10px;
  min-width: 0;
}
.view-title {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
  margin: 0;
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}
.view-kind {
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: normal;
}
</style>

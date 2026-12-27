<script setup lang="ts">
/**
 * Der Dialog „Tastenkürzel“ (hotkeys-anzeigen/03): die Übersicht aus
 * `buildKeyOverview` in einer Spalte, mit Filter, im Rahmen der Suche. Er steht
 * im Stapel als Dialog, nicht als Suche: Darüber geht nichts anderes auf.
 */
import { computed, nextTick, onMounted, ref, useTemplateRef } from 'vue'
import { buildKeyOverview } from '../../../../shared/key-overview'
import { filterOverview } from '../../../../shared/key-overview-filter'
import type { WindowKind } from '../../../../shared/key-catalog'
import { corePlugins } from '../../../../shared/plugins'
import { switchedOff } from '../../../../shared/plugins/order'
import { stoppedCommands } from '../../../../shared/plugins/registry'
import { api } from '../../app/api'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { keyOverviewKey, rangeParts, SCROLL_STEP } from '../../menus/key-overview-keys'
import { useSettingsStore } from '../../stores/settings'
import { useUserExtensionsStore } from '../../stores/user-extensions'
import MarkedText from '../search/MarkedText.vue'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import KeyOverviewRow from './KeyOverviewRow.vue'

/** `windowKind`: das Fenster einer Umgebung oder die Startseite; sie zeigt nur, was dort gilt. */
const props = defineProps<{ windowKind: WindowKind }>()
const emit = defineEmits<{ close: [] }>()
const t = useMessages()

const query = ref('')
// Ohne die Befehle abgeschalteter Erweiterungen (erweiterungen/07).
const settings = useSettingsStore()
// Dazu die geltenden Kürzel der laufenden Nutzer-Erweiterungen, nur im Fenster einer Umgebung (erweiterungen/28).
const users = useUserExtensionsStore()
const areas = computed(() =>
  buildKeyOverview({
    host: api.host.id,
    window: props.windowKind,
    m: t.value,
    stopped: stoppedCommands(corePlugins, switchedOff(corePlugins, settings.values.pluginSwitches)),
    ...(props.windowKind === 'environment' && { added: users.keyParts(currentLanguage()).added })
  })
)
const found = computed(() => filterOverview(areas.value, query.value))

const field = useTemplateRef('field')
const list = useTemplateRef('list')
onMounted(() => field.value?.focus())

/** Ein Zeichen von außerhalb kommt ans Ende des Filters, und der Fokus geht mit. */
async function typeIntoField(key: string): Promise<void> {
  query.value += key
  field.value?.focus()
  await nextTick()
  field.value?.setSelectionRange(query.value.length, query.value.length)
}

const actions = {
  clear: () => (query.value = ''),
  close: () => emit('close'),
  'scroll-up': () => list.value?.scrollBy({ top: -SCROLL_STEP }),
  'scroll-down': () => list.value?.scrollBy({ top: SCROLL_STEP }),
  type: (key: string) => void typeIntoField(key)
}

function keydown(event: KeyboardEvent): void {
  const { key, altKey, ctrlKey, metaKey, shiftKey, isComposing } = event
  const action = keyOverviewKey(
    { key, altKey, ctrlKey, metaKey, shiftKey, isComposing, inField: event.target === field.value },
    query.value
  )
  if (!action) return
  event.preventDefault()
  // Esc gilt nur dem Dialog, nicht auch dem, was darunter liegt.
  event.stopPropagation()
  actions[action](key)
}

/** Der Druck der Maus begann auf dem Hintergrund (dem Dialog selbst), nicht im Fenster. */
let pressedOnBackdrop = false

/**
 * Ein Klick auf Kopf, Fuß oder Rand lässt den Fokus im Filter: Esc, ↑, ↓ und `?`
 * kommen weiter dort an. In der Liste bleibt der Druck frei, damit sich Text
 * markieren und kopieren lässt; Zeichen gehen danach trotzdem in den Filter.
 */
function mousedown(event: MouseEvent): void {
  pressedOnBackdrop = event.target === event.currentTarget
  const target = event.target instanceof Element ? event.target : null
  if (target === field.value || target?.closest('.key-list')) return
  event.preventDefault()
}

/** Nur ein Klick, der auf dem Hintergrund begann und endet, schließt; nicht ein Ziehen aus dem Filter. */
function backdropClick(event: MouseEvent): void {
  if (event.target === event.currentTarget && pressedOnBackdrop) emit('close')
  pressedOnBackdrop = false
}
</script>

<template>
  <!--
    `return-focus`: Beim Schließen geht der Fokus dorthin zurück, wo er vorher war.
    Ein Klick neben das Fenster trifft den Dialog selbst und schließt ihn (`backdropClick`).
  -->
  <ModalDialog
    class="modal-dialog key-overview"
    aria-labelledby="key-overview-title"
    return-focus
    @close="emit('close')"
    @keydown="keydown"
    @mousedown="mousedown"
    @click="backdropClick"
  >
    <header class="dialog-heading">
      <h1 id="key-overview-title">{{ t.keyOverview.title }}</h1>
      <span class="filter">
        <AppIcon name="search" class="filter-icon" />
        <input
          ref="field"
          v-model="query"
          type="text"
          :aria-label="t.keyOverview.dialog.filter"
          :placeholder="t.keyOverview.dialog.filter"
          autocomplete="off"
          spellcheck="false"
        />
      </span>
      <button
        class="icon-button square close"
        type="button"
        :aria-label="t.keyOverview.dialog.close"
        @click="emit('close')"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <div ref="list" class="key-list">
      <section v-for="area in found" :key="area.id" :aria-labelledby="`key-area-${area.id}`">
        <h2 :id="`key-area-${area.id}`"><MarkedText :parts="rangeParts(area.title, area.titleFound)" /></h2>
        <ul>
          <KeyOverviewRow v-for="row in area.rows" :key="row.ids.join(' ')" :row="row" />
        </ul>
      </section>
      <p v-if="found.length === 0" class="empty">{{ t.keyOverview.dialog.none(query.trim()) }}</p>
    </div>
    <footer>
      <kbd class="key-hint">↑</kbd> <kbd class="key-hint">↓</kbd> {{ t.keyOverview.dialog.scroll }} ·
      <kbd class="key-hint">Esc</kbd> {{ t.keyOverview.dialog.dismiss }}
    </footer>
  </ModalDialog>
</template>

<style scoped>
/* Der Rahmen der Suche (SearchDialog.vue): oben abgesetzt; Fläche, Rahmen und Schleier aus `.modal-dialog`. */
.key-overview {
  --offset-top: min(10dvh, 80px);
  width: min(600px, calc(100vw - 22px));
  max-height: calc(100dvh - var(--offset-top) - 12px);
  margin: var(--offset-top) auto auto;
}

.key-overview[open] {
  display: flex;
  flex-direction: column;
}

.dialog-heading {
  gap: 12px;
}

.dialog-heading h1 {
  white-space: nowrap;
}

.filter {
  position: relative;
  display: flex;
  flex: 1;
  align-items: center;
  min-width: 0;
}

.filter-icon {
  position: absolute;
  left: 9px;
  color: var(--muted);
  pointer-events: none;
}

.filter input {
  width: 100%;
  padding-left: 31px;
}

/* Nur die Liste rollt; Kopf und Fuß stehen. */
.key-list {
  flex: 1;
  min-height: 0;
  padding: 6px 16px 16px;
  overflow: auto;
}

section {
  padding-top: 10px;
}

h2 {
  margin: 0 0 4px;
  padding: 0 8px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

.empty {
  margin: 0;
  padding: 18px 8px;
  color: var(--muted);
}

footer {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  /* Rechts bündig mit den Kappen der Zeilen (Rand der Liste plus Rand der Zeile). */
  padding: 8px 24px;
  color: var(--muted);
  font-size: var(--text-s);
  border-top: 1px solid var(--line);
}
</style>

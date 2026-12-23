<script setup lang="ts">
/**
 * Die Gliederung der Seite Einstellungen (app-rahmen/84, Entscheidungen 3 und 7; Entwurf `Gliederung.vue` aus
 * app-rahmen/83): oben der Filter, darunter die Gruppen; die Gruppe des gezeigten Abschnitts klappt ihre Unterpunkte
 * auf. Mit Eingabe stehen statt der Gruppen die Treffer da, je mit „Gruppe › Abschnitt“ wie im Auswahlfeld. Jeder
 * Eintrag ist ein eigener Tab-Stopp. Enter öffnet den ersten Treffer, die Pfeiltasten gehen durch die Treffer, Esc
 * leert erst den Filter; nach der Wahl ist er leer. `filterOnly` zeigt nur Feld und Treffer: So steht der Filter ohne
 * Gliederung oben auf der Seite. Den Fokuswunsch von Strg+, (Store `settings-page`) löst der Filter ein, der gerade zu
 * sehen ist.
 */
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { useCliCallMessages } from '../../composables/use-cli-call-messages'
import { usePluginStates } from '../../composables/use-plugin-states'
import { useSettingsNavigation } from '../../composables/use-settings-navigation'
import { shownEntries } from '../../settings/setting-entries'
import { filterKey, matches, stepHit, type SettingEntry } from '../../settings/settings-filter'
import { pickLabel } from '../../settings/settings-sections'
import { useSettingsPageStore } from '../../stores/settings-page'
import { useViewStore } from '../../stores/view'
import SettingsOutlineGroups from './SettingsOutlineGroups.vue'

const props = defineProps<{ filterOnly?: boolean }>()
const t = useCliCallMessages()
const words = computed(() => t.value.settingsPage)
const page = useSettingsPageStore()
const view = useViewStore()
const navigation = useSettingsNavigation()
const plugins = usePluginStates()
const field = useTemplateRef<HTMLInputElement>('field')
const root = useTemplateRef<HTMLElement>('root')

/** Treffer nur in Gruppen und Zeilen, die es gerade gibt. */
const entries = computed(() => shownEntries(t.value, plugins.running.value))
const hits = computed(() => matches(entries.value, words.value, page.query))
const filtering = computed(() => page.query.trim() !== '')
/** Ohne `filterOnly` ist die Gliederung eine benannte Navigation. */
const rootTag = computed(() => (props.filterOnly ? 'div' : 'nav'))
const rootLabel = computed(() => (props.filterOnly ? undefined : t.value.sidebar.ribbon.settings))

function pick(hit: SettingEntry): void {
  page.query = ''
  page.open(hit.section, hit.setting)
}

const hitButtons = (): HTMLButtonElement[] => [...(root.value?.querySelectorAll<HTMLButtonElement>('button.hit') ?? [])]

function onFieldKey(event: KeyboardEvent): void {
  const action = filterKey(event.key, page.query, hits.value.length)
  if (!action) return
  event.preventDefault()
  if (action === 'clear') {
    // Esc leert erst den Filter; die Schublade oder ein Dialog darunter bleibt.
    event.stopPropagation()
    page.query = ''
  } else if (action === 'pick-first') pick(hits.value[0]!)
  else hitButtons()[0]?.focus()
}

function onHitKey(event: KeyboardEvent, index: number): void {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  event.preventDefault()
  const next = stepHit(index, event.key, hits.value.length)
  if (next === 'field') field.value?.focus()
  else hitButtons()[next]?.focus()
}

/** Strg+, (Cmd+,): Der Filter, der zu sehen ist, nimmt den Fokus; in der Seitenleiste oder oben auf der Seite. */
const responsible = computed(() => view.page === 'settings' && navigation.outline.value === !props.filterOnly)
watch(
  [() => page.filterFocus, responsible],
  async ([wanted, mine]) => {
    if (!wanted || !mine) return
    await nextTick()
    if (page.takeFilter()) field.value?.focus()
  },
  { immediate: true }
)

defineExpose({
  /** Der Fokus aus Ribbon oder Schublade: auf den gezeigten Eintrag, sonst den ersten. */
  focusList(): void {
    const buttons = root.value?.querySelectorAll<HTMLButtonElement>('button[data-group], button[data-section]')
    const current =
      root.value?.querySelector<HTMLButtonElement>('button[aria-current]') ??
      root.value?.querySelector<HTMLButtonElement>('button.open')
    ;(current ?? buttons?.[0])?.focus()
  }
})
</script>

<template>
  <component
    :is="rootTag"
    ref="root"
    class="settings-outline"
    :class="{ 'filter-only': filterOnly }"
    :aria-label="rootLabel"
  >
    <input
      ref="field"
      v-model="page.query"
      type="search"
      class="settings-filter"
      :placeholder="words.filter"
      :aria-label="words.filter"
      @keydown="onFieldKey"
    />
    <template v-if="filtering">
      <ul v-if="hits.length">
        <li v-for="(hit, index) in hits" :key="`${hit.section}-${hit.setting}-${hit.label}`">
          <button type="button" class="hit" @click="pick(hit)" @keydown="onHitKey($event, index)">
            <span>{{ hit.label }}</span>
            <span class="hit-section">{{ pickLabel(words, hit.section) }}</span>
          </button>
        </li>
      </ul>
      <p v-else class="no-hits" role="status">{{ words.noHits }}</p>
    </template>
    <SettingsOutlineGroups v-else-if="!filterOnly" />
  </component>
</template>

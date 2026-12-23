<script setup lang="ts">
/**
 * Die Seite „Einstellungen“ (app-rahmen/84, Entscheidungen 2, 3 und 8; Entwurf `Seite.vue` aus app-rahmen/83): genau
 * ein Abschnitt, sein Name als `h1`, bei Unterpunkten mit der Gruppe davor. Gilt der ganze Abschnitt nur für den
 * geöffneten Ordner, steht das einmal rechts im Kopf. Ist die Gliederung nicht zu sehen (Seitenleiste eingeklappt,
 * schmales Fenster), stehen Filter und ein Auswahlfeld „Gruppe › Abschnitt“ oben. Ein neuer Abschnitt rollt nach oben
 * und gibt dem Titel den Fokus; ein Treffer des Filters rollt zu seiner Zeile (`data-setting`), markiert sie kurz und
 * gibt ihrem Bedienelement den Fokus. Den Inhalt je Abschnitt wählt `SettingsSection.vue`.
 */
import { computed, nextTick, onBeforeUnmount, useId, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useSettingsNavigation } from '../../composables/use-settings-navigation'
import {
  groupOf,
  isFolderSection,
  parentTitle,
  pickLabel,
  sectionTitle,
  SETTINGS_GROUPS,
  type SectionId
} from '../../settings/settings-sections'
import { useEnvironmentStore } from '../../stores/environment'
import { useSettingsPageStore } from '../../stores/settings-page'
import SettingsNavigation from './SettingsNavigation.vue'
import SettingsSection from './SettingsSection.vue'
import './settings-page.css'

/** Wie lange ein Treffer seine Zeile markiert und wie lange die Seite auf eine Zeile wartet, die noch lädt. */
const FLASH_MS = 1200
const ROW_WAIT_MS = 25
const ROW_TRIES = 40

const t = useMessages()
const words = computed(() => t.value.settingsPage)
const page = useSettingsPageStore()
const environment = useEnvironmentStore()
const navigation = useSettingsNavigation()
const root = useTemplateRef<HTMLElement>('root')
const heading = useTemplateRef<HTMLElement>('heading')
/** Die Seite ist eine Region, benannt nach ihrem Titel. */
const headingId = useId()

const parent = computed(() => parentTitle(words.value, page.section))
/** Der Reiter „Prompt-Texte“ gilt für den ganzen Rechner (cli-aufrufe/25, Q39), der Rest von Workflow für den Ordner. */
const machineWide = computed(() => page.section === 'workflow-templates' && page.templatesTab === 'prompts')
const scope = computed(() => {
  if (machineWide.value) return words.value.machineScope
  return isFolderSection(page.section) ? `${words.value.folderScope} · ${environment.environment?.name ?? ''}` : ''
})
const sections = computed(() => navigation.groups.value.flatMap((group) => [...SETTINGS_GROUPS[group]]))
const picked = computed({
  get: () => page.section,
  set: (section: SectionId) => page.open(section)
})

/** Fehlt die Gruppe des Abschnitts (die Erweiterung Inbox ist aus), steht Allgemein da. */
watch(
  () => navigation.groups.value.includes(groupOf(page.section)),
  (shown) => shown || page.open('general'),
  { immediate: true }
)

let unmounted = false
const timers = new Set<ReturnType<typeof setTimeout>>()
const later = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    const timer = setTimeout(() => (timers.delete(timer), resolve()), ms)
    timers.add(timer)
  })
onBeforeUnmount(() => {
  unmounted = true
  for (const timer of timers) clearTimeout(timer)
})

/** Die Zeile eines Treffers; der Abschnitt lädt vielleicht noch. Ohne sie bleibt es beim Titel. */
async function findRow(setting: string): Promise<HTMLElement | undefined> {
  for (let tries = 0; tries < ROW_TRIES && !unmounted; tries++) {
    const row = root.value?.querySelector<HTMLElement>(`[data-setting="${setting}"]`)
    if (row) return row
    await later(ROW_WAIT_MS)
  }
  return undefined
}

async function flash(row: HTMLElement): Promise<void> {
  row.scrollIntoView({ block: 'center' })
  row.setAttribute('data-flash', '')
  row.querySelector<HTMLElement>('input, select, button, textarea')?.focus({ preventScroll: true })
  await later(FLASH_MS)
  row.removeAttribute('data-flash')
}

/** Neuer Abschnitt oder Treffer: nach oben, Fokus auf den Titel; mit Ziel zur Zeile. */
watch(
  () => [page.section, page.target] as const,
  async ([section, target], [before]) => {
    // Das Einlösen des Ziels selbst ist kein neuer Sprung.
    if (!target && section === before) return
    const setting = page.takeTarget()
    await nextTick()
    root.value?.scrollTo?.({ top: 0 })
    heading.value?.focus({ preventScroll: true })
    const row = setting === undefined ? undefined : await findRow(setting)
    if (row && !unmounted) await flash(row)
  }
)

defineExpose({
  /** Für `MainPages.vue`: Den Fokus setzt die Seite selbst, solange Strg+, den Filter will oder er dort steht. */
  ownsFocus: (): boolean => page.filterFocus || !!document.activeElement?.closest('.settings-filter')
})
</script>

<template>
  <section
    ref="root"
    class="settings-page"
    :aria-labelledby="headingId"
    :data-outline="navigation.outline.value ? 'shown' : 'hidden'"
    :data-section="page.section"
  >
    <div class="settings-page-inner">
      <template v-if="!navigation.outline.value">
        <SettingsNavigation filter-only class="settings-page-filter" />
        <select v-model="picked" class="settings-page-pick" name="settings-section" :aria-label="words.section">
          <option v-for="section in sections" :key="section" :value="section">
            {{ pickLabel(words, section) }}
          </option>
        </select>
      </template>
      <header class="settings-page-head">
        <h1 :id="headingId" ref="heading" tabindex="-1">
          <span v-if="parent" class="parent">{{ parent }} /</span>
          {{ sectionTitle(words, page.section) }}
        </h1>
        <span v-if="scope" class="scope">{{ scope }}</span>
      </header>
      <SettingsSection :key="page.section" :section="page.section" />
    </div>
  </section>
</template>

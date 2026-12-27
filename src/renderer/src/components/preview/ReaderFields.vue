<script setup lang="ts">
/**
 * Die Felder der Lesedarstellung (app-rahmen/75, Entscheidung 21): im Dialog hinter „Aa“
 * (`ReaderButton.vue`) und auf der Seite Einstellungen, dieselben Wörter und Grenzen.
 * Jede Wahl schreibt sofort und gilt für alle offenen Markdown-Dateien. Mit `rows` stehen die Felder als linierte
 * Zeilen der Seite Einstellungen, Haken rechts (app-rahmen/85); der Dialog bleibt, wie er ist.
 */
import { computed } from 'vue'
import type { ReaderSettings, SettingKey, SettingValue } from '../../../../shared/settings'
import { useMessages } from '../../composables/use-i18n'
import { useSettingsStore } from '../../stores/settings'

/** `autofocus`: Die Schrift bekommt den Fokus, wenn der Dialog aufgeht. `rows`: als Zeilen der Seite Einstellungen. */
defineProps<{ autofocus?: boolean; rows?: boolean }>()

const messages = useMessages()
const labels = computed(() => messages.value.files.reader)
const settings = useSettingsStore()

/** Ein Feld von `markdownReader`. */
function choice<K extends keyof ReaderSettings>(key: K) {
  return computed({
    get: () => settings.values.markdownReader[key],
    set: (value: ReaderSettings[K]) =>
      settings.set('markdownReader', { ...settings.values.markdownReader, [key]: value })
  })
}

/** Eine eigene Einstellung. */
function setting<K extends SettingKey>(key: K) {
  return computed({
    get: () => settings.values[key],
    set: (value: SettingValue<K>) => settings.set(key, value)
  })
}

const theme = choice('theme')
const font = choice('font')
const size = choice('size')
const width = choice('width')
const leading = choice('leading')
const metadata = choice('metadata')
const initialMode = setting('markdownMode')
const doubleClick = setting('markdownDoubleClick')
const shortCode = setting('markdownShortCode')
const linkPreview = setting('markdownLinkPreview')
const selection = setting('markdownSelection')
</script>

<template>
  <div class="choices" :class="{ rows }">
    <label>
      {{ labels.theme }}
      <select v-model="theme" name="theme">
        <option v-for="(label, value) in labels.themes" :key="value" :value="value">{{ label }}</option>
      </select>
    </label>
    <label
      >{{ labels.font }}
      <select v-model="font" name="font" :autofocus="autofocus">
        <option v-for="(label, value) in labels.fonts" :key="value" :value="value">{{ label }}</option>
      </select>
    </label>
    <label
      >{{ labels.size(size) }}
      <input v-model.number="size" type="range" min="13" max="22" step="1" />
    </label>
    <label
      >{{ labels.width }}
      <select v-model="width" name="width">
        <option v-for="(label, value) in labels.widths" :key="value" :value="value">{{ label }}</option>
      </select>
    </label>
    <label
      >{{ labels.leading }}
      <select v-model="leading" name="leading">
        <option v-for="(label, value) in labels.spacings" :key="value" :value="value">{{ label }}</option>
      </select>
    </label>
    <label class="metadata"><input v-model="metadata" type="checkbox" />{{ labels.metadata }}</label>
    <label
      >{{ messages.files.markdown.modeLabel }}
      <select v-model="initialMode" name="markdown-mode">
        <option v-for="(label, value) in messages.files.markdown.modes" :key="value" :value="value">
          {{ label }}
        </option>
      </select>
    </label>
    <label class="metadata"
      ><input v-model="doubleClick" name="markdown-double-click" type="checkbox" />{{
        messages.files.markdown.doubleClick
      }}</label
    >
    <label class="metadata"
      ><input v-model="shortCode" type="checkbox" name="short-code" />{{ messages.codeBlocks.shorten }}</label
    >
    <label class="metadata"
      ><input v-model="linkPreview" type="checkbox" name="link-preview" />{{ messages.documentLinks.enable }}</label
    >
    <label class="metadata"
      ><input v-model="selection" type="checkbox" name="selection-actions" />{{
        messages.selectionActions.enable
      }}</label
    >
  </div>
</template>

<style scoped>
.choices {
  display: grid;
  gap: 12px;
}

.choices label {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 6px;
}

.choices select,
.choices input[type='range'] {
  width: min(100%, 190px);
  margin: 0;
}

.choices .metadata {
  justify-content: flex-start;
}

/* Als Zeilen der Seite Einstellungen: Linie zur nächsten, Bedienelement rechts, auch der Haken. */
.choices.rows {
  display: block;
}

.rows label {
  flex-wrap: nowrap;
  gap: 8px 24px;
  box-sizing: border-box;
  min-height: 44px;
  padding: 6px 0;
  border-bottom: 1px solid var(--line);
}

.rows select,
.rows input[type='range'] {
  width: 200px;
  max-width: 60%;
}

.rows .metadata {
  flex-direction: row-reverse;
  justify-content: space-between;
}
</style>

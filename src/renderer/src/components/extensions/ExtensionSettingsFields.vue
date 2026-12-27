<script setup lang="ts">
/**
 * Die Einstellungen einer Erweiterung aus ihrem Schema (erweiterungen/06, 07, Q18): je Feld Beschriftung links, Feld
 * rechts wie in den anderen Gruppen der Seite (`settings-page.css`). Beschriftungen ohne Deutsch stehen mit `lang="en"`
 * (Q19). Ungültige Werte hat der Host schon auf die Vorgabe zurückgesetzt; hier steht nur, was gilt.
 */
import { currentLanguage } from '../../composables/use-i18n'
import { localized, type Localized, type SettingField } from '../../extensions/extension-view'

const props = defineProps<{ extensionId: string; fields: readonly SettingField[] }>()
const emit = defineEmits<{ change: [key: string, value: boolean | string | number] }>()

const label = (text: Localized) => localized(text, currentLanguage())
const name = (field: SettingField): string => `${props.extensionId}.${field.key}`
const value = (event: Event): string => (event.target as HTMLInputElement | HTMLSelectElement).value
</script>

<template>
  <div class="settings-fields extension-settings">
    <template v-for="field in fields" :key="field.key">
      <label v-if="field.kind === 'boolean'" class="check"
        ><input
          type="checkbox"
          :name="name(field)"
          :checked="field.value"
          @change="emit('change', field.key, ($event.target as HTMLInputElement).checked)"
        /><span :lang="label(field.label).lang">{{ label(field.label).text }}</span></label
      >
      <label v-else
        ><span :lang="label(field.label).lang">{{ label(field.label).text }}</span>
        <select
          v-if="field.kind === 'choice'"
          :name="name(field)"
          :value="field.value"
          @change="emit('change', field.key, value($event))"
        >
          <option
            v-for="option in field.options"
            :key="option.value"
            :value="option.value"
            :lang="label(option.label).lang"
          >
            {{ label(option.label).text }}
          </option>
        </select>
        <input
          v-else-if="field.kind === 'number'"
          type="number"
          class="setting-input"
          :name="name(field)"
          :value="field.value"
          :min="field.min"
          :max="field.max"
          @change="emit('change', field.key, Number(value($event)))" />
        <input
          v-else
          type="text"
          class="setting-input"
          :name="name(field)"
          :value="field.value"
          @change="emit('change', field.key, value($event))"
      /></label>
    </template>
  </div>
</template>

<style scoped>
/* Unter der Zeile der Erweiterung, eingerückt auf ihren Namen. */
.extension-settings {
  padding: 4px 0 12px 24px;
}

.setting-input {
  width: min(100%, 190px);
  margin: 0;
}
</style>

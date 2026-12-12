<script setup lang="ts">
import { LANGUAGES, languageNames, type Language } from '../../../../shared/i18n'
import { useMessages } from '../../composables/use-i18n'

/** Die Sprache der Dateien in „Projekt einrichten“ (setup-onboarding/05), als Segmente. */
defineProps<{ language: Language; disabled: boolean }>()
const emit = defineEmits<{ choose: [language: Language] }>()
const t = useMessages()
</script>

<template>
  <div class="field language-field">
    <span id="setup-language" class="caption">{{ t.setup.dialog.language }}</span>
    <div class="segmented" role="group" aria-labelledby="setup-language" aria-describedby="setup-language-hint">
      <button
        v-for="option in LANGUAGES"
        :key="option"
        type="button"
        :lang="option"
        :aria-pressed="language === option"
        :disabled="disabled"
        @click="emit('choose', option)"
      >
        {{ languageNames[option] }}
      </button>
    </div>
    <small id="setup-language-hint">{{ t.setup.dialog.languageHint }}</small>
  </div>
</template>

<style scoped>
/* Feld und Breite: `.field` und `.language-field` im Dialog; der Hinweis wie dort `.field small`. */
.language-field small {
  line-height: 1.45;
}

/* Die Rille: `.segmented` in styles/buttons.css. Außen so hoch wie das Feld daneben (36 px). */
.segmented {
  display: inline-flex;
  align-self: flex-start;
}

.segmented button {
  min-height: 30px;
  padding: 0 14px;
}
</style>

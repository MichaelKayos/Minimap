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

/* Wie die Segmente im Ticket (Übersicht | Markdown), hier so hoch wie das Feld daneben. */
.segmented {
  display: inline-flex;
  align-self: flex-start;
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
  overflow: hidden;
}

.segmented button {
  min-height: 34px;
  padding: 4px 14px;
  font: inherit;
  color: var(--muted);
  background: var(--inset);
  border: 0;
  cursor: pointer;
  outline-offset: -2px;
}

.segmented button + button {
  border-left: 1px solid var(--field-line);
}

.segmented button:hover:not(:disabled) {
  color: var(--text);
  background: var(--hover);
}

.segmented button[aria-pressed='true'] {
  color: var(--text);
  font-weight: 600;
  background: var(--selected);
}

.segmented button:disabled {
  cursor: default;
}
</style>

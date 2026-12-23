<script setup lang="ts">
/** Die Sprache des Skills im Dialog „Als Skill speichern …“ (workflows/32), vorbelegt mit der der App. */
import { LANGUAGES, languageNames, type Language } from '../../../../shared/i18n'

defineProps<{ caption: string; busy: boolean }>()
const language = defineModel<Language>({ required: true })
</script>
<template>
  <div class="field">
    <span id="workflow-skill-language" class="caption">{{ caption }}</span>
    <div class="segmented" role="group" aria-labelledby="workflow-skill-language">
      <button
        v-for="option in LANGUAGES"
        :key="option"
        type="button"
        :lang="option"
        :aria-pressed="language === option"
        :disabled="busy"
        @click="language = option"
      >
        {{ languageNames[option] }}
      </button>
    </div>
  </div>
</template>
<style scoped>
.segmented {
  align-self: flex-start;
}
</style>

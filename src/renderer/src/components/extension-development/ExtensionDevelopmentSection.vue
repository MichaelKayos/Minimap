<script setup lang="ts">
/**
 * Abschnitt der Kern-Erweiterung „Erweiterungs-Entwicklung“ in Einstellungen › Erweiterungen (erweiterungen/32, vorher
 * der feste Block „Entwicklung“ aus erweiterungen/06, 13; Q25, Q36): der Entwicklungsordner und die Vorlage „Neue
 * Erweiterung…“ mit Kennung. Er steht unter ihrer Zeile (Behälter `settingsSections`, erweiterungen/29), solange sie
 * läuft; einen eigenen Schalter hat er nicht mehr (die Erweiterung an heißt Entwicklermodus an). Der
 * Entwicklungsordner ist der Ordner genau einer Erweiterung; nur sie lädt ohne Vertrauensfrage, und nur für sie dürfen
 * die Werkzeuge neu laden. Die Vorlage gibt es im Fenster eines Ordners (`here`): Die Session legt die Erweiterung
 * unter `.minimap/extensions/<id>/` an, danach wählt der Nutzer diesen Ordner selbst (kein Werkzeug setzt ihn).
 */
import { computed, onMounted, ref, useId } from 'vue'
import { CLI_NAME } from '../../../../shared/plugins/define'
import { useMessages } from '../../composables/use-i18n'
import { useExtensionDevelopmentStore } from '../../stores/extension-development'

const messages = useMessages()
// Die Texte aus dem eigenen Katalog der Erweiterung (erweiterungen/32).
const t = computed(() => messages.value.extensionDevelopment)
const development = useExtensionDevelopmentStore()
const hintId = useId()
const id = ref('')
const valid = computed(() => id.value.length <= 64 && CLI_NAME.test(id.value))
const idInput = ref<HTMLInputElement>()
onMounted(() => void development.load())

defineExpose({
  /** Für den Befehl „Neue Erweiterung…“: der Fokus auf das erste Feld des Abschnitts. */
  focusSection: () => idInput.value?.focus()
})
</script>

<template>
  <div class="settings-fields" data-origin="developer">
    <div class="folder">
      <span>{{ t.section.folder }}</span>
      <code v-if="development.state.folder" class="path">{{ development.state.folder }}</code>
      <span v-else class="path">{{ t.section.noFolder }}</span>
      <button type="button" class="button" @click="development.chooseFolder()">{{ t.section.choose }}</button>
      <small class="field-hint">{{ t.section.folderHint }}</small>
    </div>
    <form v-if="development.state.here" class="new-extension" @submit.prevent="valid && development.newExtension(id)">
      <label
        >{{ t.section.id }}
        <input
          ref="idInput"
          v-model.trim="id"
          class="setting-input"
          name="extension-id"
          spellcheck="false"
          autocomplete="off"
          :aria-describedby="hintId"
      /></label>
      <button type="submit" class="button" :disabled="!valid" aria-haspopup="dialog">
        {{ t.newExtension }}
      </button>
      <small :id="hintId" class="field-hint">{{ t.section.idHint }}</small>
    </form>
    <p v-else class="not-here">{{ t.section.notHere }}</p>
  </div>
</template>

<style scoped>
.folder,
.new-extension {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;
}

.path {
  flex: 1;
  min-width: 0;
  color: var(--muted);
  overflow-wrap: anywhere;
}

/* Nur ein gewählter Ordner steht als Pfad; „Kein Ordner gewählt“ ist Text. */
code.path {
  font: var(--text-s) var(--mono);
}

.new-extension label {
  display: flex;
  align-items: center;
  gap: 8px;
}

.new-extension input {
  font-family: var(--mono);
}

.folder .field-hint,
.new-extension .field-hint {
  flex-basis: 100%;
  margin-top: 0;
  color: var(--muted);
}

.not-here {
  margin: 0;
  color: var(--muted);
}
</style>

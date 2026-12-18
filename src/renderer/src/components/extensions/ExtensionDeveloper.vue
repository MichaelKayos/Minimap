<script setup lang="ts">
/**
 * Abschnitt „Entwicklung“ der Liste der Erweiterungen (erweiterungen/06, Q25, Q36; gebaut mit 13): Entwicklermodus
 * und Entwicklungsordner, dazu die Vorlage „Neue Erweiterung…“ mit Kennung. Der Entwicklungsordner ist der Ordner
 * genau einer Erweiterung; nur sie lädt ohne Vertrauensfrage, und nur für sie dürfen die Werkzeuge neu laden. Die
 * Vorlage gibt es im Fenster eines Ordners (`here`), sobald der Modus an ist: Die Session legt die Erweiterung unter
 * `.minimap/extensions/<id>/` an, danach wählt der Nutzer diesen Ordner selbst (kein Werkzeug setzt ihn). Aus
 * `SettingsExtensions.vue` herausgelöst, damit deren Vorlage schlicht bleibt.
 */
import { computed, ref, useId } from 'vue'
import { CLI_NAME } from '../../../../shared/plugins/define'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ developer?: boolean; developerFolder?: string | undefined; here?: boolean }>()
const emit = defineEmits<{ 'update:developer': [on: boolean]; chooseFolder: []; newExtension: [id: string] }>()

const messages = useMessages()
const t = computed(() => messages.value.extensions)
const headingId = useId()
const hintId = useId()
const id = ref('')
const valid = computed(() => id.value.length <= 64 && CLI_NAME.test(id.value))
</script>

<template>
  <section data-origin="developer" :aria-labelledby="headingId">
    <h3 :id="headingId">{{ t.developer.title }}</h3>
    <div class="settings-fields">
      <label class="check"
        ><input
          type="checkbox"
          name="extensions-developer"
          :checked="developer"
          @change="emit('update:developer', ($event.target as HTMLInputElement).checked)"
        />{{ t.developer.mode }}</label
      >
      <div v-if="developer" class="folder">
        <span>{{ t.developer.folder }}</span>
        <code v-if="developerFolder" class="path">{{ developerFolder }}</code>
        <span v-else class="path">{{ t.developer.noFolder }}</span>
        <button type="button" class="button" @click="emit('chooseFolder')">{{ t.developer.choose }}</button>
        <small class="field-hint">{{ t.developer.folderHint }}</small>
      </div>
      <form v-if="developer && here" class="new-extension" @submit.prevent="valid && emit('newExtension', id)">
        <label
          >{{ t.developer.id }}
          <input
            v-model.trim="id"
            class="setting-input"
            name="extension-id"
            spellcheck="false"
            autocomplete="off"
            :aria-describedby="hintId"
        /></label>
        <button type="submit" class="button" :disabled="!valid" aria-haspopup="dialog">
          {{ t.developer.newExtension }}
        </button>
        <small :id="hintId" class="field-hint">{{ t.developer.idHint }}</small>
      </form>
      <p v-else-if="developer" class="not-here">{{ t.developer.notHere }}</p>
    </div>
  </section>
</template>

<style scoped>
/* Schalter und Name auf den Kanten der Liste darüber (ExtensionRow.vue): ohne Rand des Browsers, so weit vom Namen wie dort. */
.check input {
  margin: 0 4px 0 0;
}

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

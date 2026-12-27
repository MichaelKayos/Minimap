<script setup lang="ts">
/**
 * Abschnitt „Erweiterungen“ (app-rahmen/83): die echte Liste (`SettingsExtensions.vue`). Die Beispieldaten der Werkbank
 * kennen keine Erweiterungen; der Clickdummy leiht sich die erfundenen aus erweiterungen/06.
 */
import { ref } from 'vue'
import { useClickdummy } from '@clickdummy/kit'
import SettingsExtensions from '@src/renderer/src/components/extensions/SettingsExtensions.vue'
import { normal } from '../../../erweiterungen/prototype/einstellungen/daten'

const { record } = useClickdummy()
const developer = ref(false)
</script>

<template>
  <div data-setting="extensions">
    <SettingsExtensions
      v-model:developer="developer"
      :entries="normal"
      with-developer
      @toggle="(id, on) => record({ channel: 'extensions.set-enabled', payload: { id, on } })"
      @reload="(id) => record({ channel: 'extensions.reload', payload: { id } })"
    />
  </div>
</template>

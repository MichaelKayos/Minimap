<script setup lang="ts">
/**
 * Eine HTML-Datei gerendert (Spec `html-vorschau` 4.2, 4.3): ein abgeschotteter
 * Rahmen mit der Adresse des Hauptprozesses, darüber die Leiste für einen Link
 * nach außen. Der Rahmen öffnet nichts selbst; erst der Knopf der Leiste.
 */
import { onBeforeUnmount, onMounted, ref } from 'vue'
import type { PreviewSlot } from '../../../../shared/explorer'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{
  url: string
  title: string
  /** Hälfte und Datei der Vorschau: Nur ihre Link-Anfragen gelten hier. */
  previewSlot: PreviewSlot
  path: string
}>()

const t = useMessages()
/** Die letzte Anfrage; eine neue ersetzt sie. */
const address = ref<string>()

function openInBrowser(): void {
  if (address.value) api.app.openExternal({ url: address.value })
  address.value = undefined
}

let unsubscribe: (() => void) | undefined
onMounted(() => {
  unsubscribe = api.preview.onLinkRequested((request) => {
    if (request.slot === props.previewSlot && request.path === props.path) address.value = request.address
  })
})
onBeforeUnmount(() => unsubscribe?.())
</script>

<template>
  <div class="html-view">
    <p v-if="address" class="banner notice-banner link-request" role="status">
      <bdi class="link-text">{{ t.files.preview.linkRequest(address) }}</bdi>
      <button type="button" class="button open" @click="openInBrowser">{{ t.files.preview.openInBrowser }}</button>
      <button type="button" class="button dismiss" @click="address = undefined">{{ t.files.preview.dismissLink }}</button>
    </p>
    <iframe :src="url" :title="title" sandbox="allow-scripts allow-forms" referrerpolicy="no-referrer"></iframe>
  </div>
</template>

<style scoped>
.html-view {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.link-request {
  flex-shrink: 0;
}

.link-text {
  min-width: 0;
  overflow-wrap: anywhere;
}

.link-request .button {
  white-space: normal;
}

/* Weiß wie im Browser, wenn die Datei keinen Hintergrund setzt. */
iframe {
  display: block;
  flex: 1;
  width: 100%;
  min-height: 0;
  border: 0;
  background: var(--page-paper);
}
</style>
